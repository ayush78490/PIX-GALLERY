"use client";

import { useState, type InputHTMLAttributes } from "react";
import Icon from "@/components/Icon";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/** A password field with a show / hide button on the right. */
export default function PasswordInput({ className = "field", ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={`${className} pr-11`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={props.id}
        className="absolute right-0 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center text-muted transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-ink"
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
