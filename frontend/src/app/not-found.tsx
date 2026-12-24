import { PublicPage } from "@/components/landing/public-page";
import { Button, PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <PublicPage>
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <PageHeader title="Page not found" subtitle="The link may be old, or typed incorrectly." />
        <Button href="/">Go to the home page</Button>
      </div>
    </PublicPage>
  );
}
