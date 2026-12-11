export function FrontdeskMark() {
  return (
    <span
      aria-hidden="true"
      data-slot="frontdesk-mark"
      className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-primary text-primary-foreground"
    >
      <span className="relative size-4">
        <span className="absolute inset-y-0 left-0 w-[3px] rounded-full bg-current" />
        <span className="absolute inset-x-0 top-0 h-[3px] rounded-full bg-current" />
        <span className="absolute left-0 top-1/2 h-[3px] w-3 -translate-y-1/2 rounded-full bg-current" />
      </span>
    </span>
  );
}
