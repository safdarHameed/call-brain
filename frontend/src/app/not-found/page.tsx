import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full text-center">
        <div className="mb-8">
          <h1 className="text-6xl font-bold text-gray-900 mb-4">404</h1>
          <h2 className="text-2xl font-semibold text-gray-700 mb-2">
            Agency Not Found
          </h2>
          <p className="text-gray-600 mb-8">
            The agency you're looking for doesn't exist or hasn't been
            configured yet.
          </p>
        </div>

        <div className="space-y-4">
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              What happened?
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              This domain is not associated with any agency in our system. The
              agency may not exist or the domain hasn't been properly
              configured.
            </p>

            <div className="space-y-3">
              <div className="text-left">
                <h4 className="font-medium text-gray-900 text-sm mb-1">
                  Possible reasons:
                </h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• The agency hasn't been created yet</li>
                  <li>• The domain hasn't been connected to an agency</li>
                  <li>• There's a typo in the domain name</li>
                  <li>• The agency account has been deactivated</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild variant="default">
              <Link href={process.env.NEXT_PUBLIC_PLATFORM_URL || "/"}>
                Visit Platform
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={process.env.NEXT_PUBLIC_CONTACT_URL || "/contact"}>
                Contact Support
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-8 text-sm text-gray-500">
          <p>
            If you believe this is an error, please contact our support team.
          </p>
        </div>
      </div>
    </div>
  );
}
