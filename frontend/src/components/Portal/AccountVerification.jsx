import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  useCopy,
  PageHeading,
  Card,
  Notice,
  ActionButton,
  ActionForm,
  Field,
} from "./PortalUI";
import "./portal.css";
export default function AccountVerification() {
  const c = useCopy(),
    { user, sendOtp, verifyOtp, logout } = useAuth(),
    [sent, setSent] = useState(false);
  const target = user.email
    ? { email: user.email, channel: "email" }
    : { phone: user.phone, channel: "whatsapp" };
  return (
    <div className="niramoy-portal p-public-pass">
      <div className="p-pass-container">
        <PageHeading
          title={c("Verify your account", "আপনার অ্যাকাউন্ট যাচাই করুন")}
          description={c(
            "Confirm your contact information to open your workspace.",
            "কর্মক্ষেত্র খুলতে আপনার যোগাযোগের তথ্য নিশ্চিত করুন।",
          )}
        />
        <Card title={c("Account verification", "অ্যাকাউন্ট যাচাই")}>
          <Notice>
            {c(
              "Verification uses the same secure OTP service as sign-in. Your dashboard opens after successful verification.",
              "সাইন ইনের নিরাপদ OTP সেবা দিয়ে যাচাই করা হবে। সফল যাচাইয়ের পরে ড্যাশবোর্ড খুলবে।",
            )}
          </Notice>
          <p>{user.email || user.phone}</p>
          <ActionButton
            action={async () => {
              await sendOtp(target);
              setSent(true);
            }}
          >
            {sent
              ? c("Resend verification code", "যাচাই কোড আবার পাঠান")
              : c("Send verification code", "যাচাই কোড পাঠান")}
          </ActionButton>
          {sent && (
            <ActionForm
              label={c("Verify & continue", "যাচাই করে এগিয়ে যান")}
              onSubmit={async (form) => {
                await verifyOtp({ ...target, otp: form.get("otp") });
              }}
            >
              <Field
                label={c(
                  "Six-digit verification code",
                  "ছয় সংখ্যার যাচাই কোড",
                )}
                name="otp"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                autoComplete="one-time-code"
              />
            </ActionForm>
          )}
          <div className="p-row-actions">
            <button onClick={logout}>{c("Sign out", "সাইন আউট")}</button>
          </div>
        </Card>
      </div>
    </div>
  );
}
