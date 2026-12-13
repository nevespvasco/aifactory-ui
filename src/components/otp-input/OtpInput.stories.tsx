import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CircleAlert, Mail } from "lucide-react";
import { OtpInput } from "./OtpInput";

const meta = {
  title: "Forms/Otp Input",
  component: OtpInput,
  tags: ["autodocs"],
  args: { length: 6, separatorAfter: [3], type: "numeric", onValueChange: fn(), onComplete: fn() },
  argTypes: {
    type: { control: "inline-radio", options: ["numeric", "alphanumeric"] },
    value: { control: false },
  },
} satisfies Meta<typeof OtpInput>;

export default meta;
type Story = StoryObj<typeof meta>;

function Demo({ email, demo }: { email: string; demo: string }) {
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [secs, setSecs] = useState(30);

  useEffect(() => {
    const t = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const takeOver = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setValue("");
    setVerifying(false);
    setInvalid(false);
  };

  useEffect(() => {
    timers.current = [];
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    const code = "481973";
    [...code].forEach((_, i) => at(700 + i * 150, () => setValue(code.slice(0, i + 1))));
    at(1750, () => setVerifying(true));
    at(2750, () => {
      setVerifying(false);
      setInvalid(true);
    });
    at(3650, () => {
      setInvalid(false);
      setValue("");
    });
    const digits = demo.replace(" ", "");
    [...digits].forEach((_, i) => at(4000 + i * 160, () => setValue(digits.slice(0, i + 1))));
    const scheduled = timers.current;
    return () => scheduled.forEach(clearTimeout);
  }, [demo]);

  return (
    <div className="ring-card w-[400px] max-w-full rounded-[10px] bg-surface text-center">
      <div className="flex flex-col items-center px-8 pb-[25px] pt-7">
        <span className="ring-card grid size-9 place-items-center rounded-md bg-surface text-white/50">
          <Mail className="size-4" strokeWidth={1.5} />
        </span>
        <h3 className="mt-3.5 text-[15px] font-medium leading-[19px] text-white">Check your email</h3>
        <p className="mt-[7px] text-[13px] leading-4 text-fg-soft">
          We sent a code to <strong className="font-medium text-fg">{email}</strong>
        </p>
        <div className="mt-[25px]" onFocusCapture={takeOver}>
          <OtpInput value={value} onValueChange={setValue} separatorAfter={[3]} invalid={invalid} verifying={verifying} />
        </div>
        {invalid && (
          <p className="mt-3 flex items-center gap-2 text-[13px] text-muted">
            <CircleAlert className="size-3.5 text-danger" strokeWidth={1.5} />
            That code didn't work. 2 tries left.
          </p>
        )}
        <p className="mt-[21px] flex gap-[7.5px] text-xs leading-[15px] text-muted">
          <span>Didn't get a code?</span>
          <span className="animate-[ui-in_0.26s_var(--ease-out-quint)_both] text-fg-soft [--in-blur:2px] [--in-y:3px]">
            Resend in<span className="ml-[3.5px] tabular-nums text-fg">0:{String(secs).padStart(2, "0")}</span>
          </span>
        </p>
      </div>
      <p className="border-t border-white/8 pb-[11px] pt-3 text-xs leading-[15px] text-muted">
        Demo code: <span className="tabular-nums text-fg">{demo}</span>
      </p>
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/otp-input-dark.mp4`). */
export const Overview: Story = {
  render: () => <Demo email="maya@acme.com" demo="482 913" />,
};

export const Playground: Story = {};

export const Invalid: Story = { args: { defaultValue: "481973", invalid: true } };
export const Disabled: Story = { args: { defaultValue: "482", disabled: true } };
export const Alphanumeric: Story = { args: { type: "alphanumeric", defaultValue: "A7" } };
