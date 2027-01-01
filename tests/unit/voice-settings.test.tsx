// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createI18nInstance } from "@/i18n";
import type { Voice, VoiceState } from "@/features/voice-settings/types";
import { VoiceSettingsPage } from "@/features/voice-settings/voice-settings";

const business = vi.hoisted(() => ({ role: "admin" }));
vi.mock("@/features/dashboard/business-context", () => ({
  useBusiness: () => ({ base: "/tenants/t1", userId: "u1", business }),
}));

const voices: Voice[] = [
  { id: "ishita_enhi_customer", name: "Ishita", model: "bulbul:v4-flash", gender: "female", style: "friendly", languages: ["en-IN", "hi-IN"], recommended: true },
  { id: "rohan_en_recovery", name: "Rohan", model: "bulbul:v4-flash", gender: "male", style: "firm", languages: ["en-IN"], recommended: true },
  { id: "simran_en_sales", name: "Simran", model: "bulbul:v4-flash", gender: "female", style: "lively", languages: ["en-IN"], recommended: false },
  { id: "kabir", name: "Kabir", model: "bulbul:v3", gender: "male", style: null, languages: ["en-IN", "hi-IN"], recommended: false },
];
const state: VoiceState = {
  provider: "sarvam", voice: "ishita_enhi_customer", voice_name: "Ishita", languages: ["en-IN"], can_store_keys: true,
  listening_model: "saaras:v4", thinking_model: "sarvam-105b-conversations",
  listening_models: ["saaras:v4", "saaras:v3-realtime"], thinking_models: ["sarvam-105b-conversations", "gemma4"],
  providers: [
    { provider: "sarvam", status: "included", last_four: null },
    { provider: "openai", status: "rejected", last_four: "4f2a" },
    { provider: "cartesia", status: "coming_soon", last_four: null },
  ],
};
let requests: { url: string; method: string; body?: unknown }[];
let sampleResponse: () => Response;
let keyResponse: () => Response;
const play = vi.fn(async () => {});
const pause = vi.fn();

beforeEach(() => {
  business.role = "admin";
  requests = [];
  sampleResponse = () => new Response("audio", { headers: { "content-type": "audio/wav" } });
  keyResponse = () => Response.json(state);
  play.mockClear();
  pause.mockClear();
  vi.stubGlobal("Audio", class { src = ""; play = play; pause = pause; });
  URL.createObjectURL = vi.fn(() => "blob:sample");
  URL.revokeObjectURL = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async (input: string, init: RequestInit = {}) => {
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    requests.push({ url: input, method: init.method ?? "GET", body });
    if (input.includes("/sample?")) return sampleResponse();
    if (input.endsWith("/voices")) return Response.json(voices);
    if (init.method === "POST") return keyResponse();
    if (init.method === "PATCH") return Response.json({ ...state, ...body, voice_name: "Rohan" });
    return Response.json(state);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function open(panel = "Speaking") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>
    <I18nextProvider i18n={createI18nInstance()}>{children}</I18nextProvider></QueryClientProvider>;
  render(<VoiceSettingsPage />, { wrapper });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: `${panel} details` }));
  if (panel === "Speaking") await screen.findByRole("radio", { name: "Rohan" });
  return user;
}

it("shows recommended voices first and filters the rest", async () => {
  const user = await open();
  expect(screen.queryByRole("radio", { name: "Simran" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Show all 3 voices" }));
  expect(screen.getByRole("radio", { name: "Simran" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Male" }));
  expect(screen.queryByRole("radio", { name: "Simran" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "All" }));
  await user.selectOptions(screen.getByRole("combobox", { name: "Filter by style" }), "lively");
  expect(screen.queryByRole("radio", { name: "Rohan" })).toBeNull();
  expect(screen.getByRole("radio", { name: "Simran" })).toBeTruthy();
});

it("saves a new voice only after the admin confirms", async () => {
  const user = await open();
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
  await user.click(screen.getByRole("radio", { name: "Rohan" }));
  expect(requests.some(request => request.method === "PATCH")).toBe(false);
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull());
  expect(requests.find(request => request.method === "PATCH")).toEqual({
    url: "/api/recruitment/tenants/t1/voice-settings", method: "PATCH",
    body: { provider: "sarvam", voice: "rohan_en_recovery", languages: ["en-IN"],
      listening_model: "saaras:v4", thinking_model: "sarvam-105b-conversations" },
  });
});

it("blocks Hindi calls with a voice that only speaks English", async () => {
  const user = await open();
  await user.click(screen.getByRole("radio", { name: "Rohan" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  await user.click(await screen.findByRole("radio", { name: /English \+ Hindi/ }));
  expect(screen.getByText(/Rohan speaks English only/)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Choose a voice" }));
  await screen.findByRole("dialog");
  expect((screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement).disabled).toBe(true);
  await user.click(screen.getByRole("radio", { name: "Ishita" }));
  expect((screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement).disabled).toBe(false);
});

it("plays one sample at a time and reuses it", async () => {
  const user = await open();
  await user.click(screen.getByRole("button", { name: "Play Rohan in English" }));
  await user.click(await screen.findByRole("button", { name: "Stop Rohan in English" }));
  await user.click(screen.getByRole("button", { name: "Play Rohan in English" }));
  await screen.findByRole("button", { name: "Stop Rohan in English" });
  expect(requests.filter(request => request.url.includes("/sample?"))).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Play Ishita in Hindi" }));
  await screen.findByRole("button", { name: "Stop Ishita in Hindi" });
  expect(screen.getByRole("button", { name: "Play Rohan in English" })).toBeTruthy();
});

it("stops the sample when the panel closes", async () => {
  const user = await open();
  await user.click(screen.getByRole("button", { name: "Play Ishita in English" }));
  await within(screen.getByRole("dialog")).findByRole("button", { name: "Stop Ishita in English" });
  pause.mockClear();
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(pause).toHaveBeenCalled();
  expect(await screen.findByRole("button", { name: "Play Ishita in English" })).toBeTruthy();
});

it("shows why a key was refused without a generic toast on top", async () => {
  const toast = vi.fn();
  window.addEventListener("hr-feedback", toast);
  keyResponse = () => Response.json({ error: { message: "The provider did not accept the key." } }, { status: 422 });
  const user = await open();
  await user.click(screen.getByRole("button", { name: "Replace" }));
  await user.type(screen.getByLabelText("OpenAI API key"), "wrong-provider-key-0000");
  await user.click(screen.getByRole("button", { name: "Check and save" }));
  expect(await screen.findByText("The provider did not accept the key.")).toBeTruthy();
  expect(toast).not.toHaveBeenCalled();
  window.removeEventListener("hr-feedback", toast);
});

it("explains a sample that cannot be played", async () => {
  sampleResponse = () => Response.json({ error: { message: "Wait a minute and try again." } }, { status: 429 });
  const user = await open();
  await user.click(screen.getByRole("button", { name: "Play Rohan in English" }));
  expect(await screen.findByText("Wait a minute and try again.")).toBeTruthy();
  expect(play).not.toHaveBeenCalled();
});

it("opens the provider section when a key needs attention and never shows the key", async () => {
  const user = await open();
  const openai = within(screen.getByRole("dialog")).getByText("Needs attention").closest("li")!;
  expect(within(openai).getByText("••••••••4f2a")).toBeTruthy();
  await user.click(within(openai).getByRole("button", { name: "Replace" }));
  const field = within(openai).getByLabelText("OpenAI API key") as HTMLInputElement;
  expect(field.type).toBe("password");
  await user.type(field, "new-provider-key-9999");
  await user.click(within(openai).getByRole("button", { name: "Check and save" }));
  await waitFor(() => expect(requests.find(request => request.method === "POST")?.body)
    .toEqual({ provider: "openai", api_key: "new-provider-key-9999" }));
});

it("lets recruiters listen but not change anything", async () => {
  business.role = "recruiter";
  await open();
  expect(screen.getByText(/Ask an admin to change these settings/)).toBeTruthy();
  for (const option of screen.getAllByRole("radio")) expect((option as HTMLInputElement).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Replace" })).toBeNull();
  expect(screen.getByRole("button", { name: "Play Rohan in English" })).toBeTruthy();
});

it("lists the voices of the chosen voice model", async () => {
  const user = await open();
  expect(screen.queryByRole("radio", { name: "Kabir" })).toBeNull();
  await user.selectOptions(screen.getByRole("combobox", { name: "Sarvam voice model" }), "bulbul:v3");
  expect(screen.getByRole("radio", { name: "Kabir" })).toBeTruthy();
  expect(screen.queryByRole("radio", { name: "Rohan" })).toBeNull();
});

it("lets an admin change a model and never mentions a Frontdesk key", async () => {
  const user = await open("Thinking");
  const panel = await screen.findByRole("dialog");
  expect(within(panel).getByText("Provided by Frontdesk")).toBeTruthy();
  expect(within(panel).getByRole("option", { name: "sarvam-105b-conversations (Recommended)" })).toBeTruthy();
  await user.selectOptions(within(panel).getByRole("combobox", { name: "Model" }), "gemma4");
  await user.click(within(panel).getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(requests.find(request => request.method === "PATCH")?.body)
    .toMatchObject({ voice: "ishita_enhi_customer", listening_model: "saaras:v4", thinking_model: "gemma4" }));
});

it("shows recruiters the model without letting them change it", async () => {
  business.role = "recruiter";
  await open("Listening");
  const model = await screen.findByRole("combobox", { name: "Model" }) as HTMLSelectElement;
  expect([model.value, model.disabled]).toEqual(["saaras:v4", true]);
});
