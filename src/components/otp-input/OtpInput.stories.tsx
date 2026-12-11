import { useEffect, useState } from "react";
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

export const Playground: Story = {};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Demo({ email, demo }: { email: string; demo: string }) {
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [secs, setSecs] = useState(30);

  useEffect(() => {
    const t = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const type = async (s: string, from = "") => {
        let v = from;
        for (const c of s) {
          await wait(160);
          if (!live) return;
          v += c;
          setValue(v);
        }
      };
      await wait(500);
      await type("48");
      await wait(500);
      setValue("4");
      await wait(150);
      await type("81973", "4");
      setVerifying(true);
      await wait(500);
      setVerifying(false);
      setInvalid(true);
      await wait(900);
      setInvalid(false);
      setValue("");
      await wait(300);
      await type(demo.replace(" ", ""));
    })();
    return () => {
      live = false;
    };
  }, [demo]);

  return (
    <div className="w-[400px] max-w-full overflow-hidden rounded-xl border border-line bg-canvas text-center">
      <div className="flex flex-col items-center px-8 pb-[19px] pt-6">
        <span className="grid size-10 place-items-center rounded-lg border border-line bg-surface text-muted">
          <Mail className="size-4" strokeWidth={1.5} />
        </span>
        <h3 className="mt-[11px] text-[15px] font-medium text-fg">Check your email</h3>
        <p className="mt-1 text-[13px] text-muted">
          We sent a code to <span className="font-medium text-fg">{email}</span>
        </p>
        <OtpInput className="mt-6" value={value} onValueChange={setValue} separatorAfter={[3]} invalid={invalid} verifying={verifying} />
        {invalid && (
          <p className="mt-3 flex items-center gap-2 text-[13px] text-muted">
            <CircleAlert className="size-3.5 text-danger" strokeWidth={1.5} />
            That code didn't work. 2 tries left.
          </p>
        )}
        <p className="mt-[18px] text-[12px] text-subtle">
          Didn't get a code? <span className="text-fg-soft">Resend in</span>{" "}
          <span className="tabular-nums text-fg">0:{String(secs).padStart(2, "0")}</span>
        </p>
      </div>
      <div className="border-t border-line py-3 text-[12.5px] text-subtle">
        Demo code: <span className="text-fg">{demo}</span>
      </div>
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/otp-input-dark.mp4`). */
export const Overview: Story = {
  render: () => <Demo email="maya@acme.com" demo="482 913" />,
};

export const Invalid: Story = { args: { defaultValue: "481973", invalid: true } };
export const Disabled: Story = { args: { defaultValue: "482", disabled: true } };
export const Alphanumeric: Story = { args: { type: "alphanumeric", defaultValue: "A7" } };
