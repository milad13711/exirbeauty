import { SignupWizard } from "@/components/SignupWizard";

export const metadata = { title: "ثبت‌نام رایگان | اکسیر بیوتی" };

export default function Signup() {
  return (
    <>
      <h1 className="mb-1 text-center text-xl font-extrabold text-ink sm:text-2xl">سالن خود را رایگان بسازید</h1>
      <p className="mb-5 text-center text-[13px] text-ink2">کمتر از یک دقیقه · برای همیشه رایگان</p>
      <SignupWizard />
    </>
  );
}
