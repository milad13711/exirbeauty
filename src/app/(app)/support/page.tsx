import { Card, PageTitle } from "@/components/ui";

export default function Support() {
  return (
    <>
      <PageTitle title="پشتیبانی" sub="سؤال یا مشکلی دارید؟ با تیم اکس بیوتی در تماس باشید" />
      <Card className="max-w-xl p-5 text-sm leading-7 text-ink2">
        پشتیبانی از طریق <a className="font-bold underline" href="https://eta.co.ir" target="_blank" rel="noreferrer">شرکت اکسیرتجارت امین</a> انجام می‌شود. ثبت تیکت درون برنامه هنوز فعال نیست.
      </Card>
    </>
  );
}
