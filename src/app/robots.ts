import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/seo";

// Until launch everything is blocked. After launch, the public pages are
// open and the signed-in areas are not (they show nothing to a crawler
// anyway, but there is no reason to list them).
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  const privateAreas = ["admin", "super", "teacher", "me", "learn", "lessons", "delete-account"];
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/auth/", ...privateAreas.flatMap((area) => [`/am/${area}`, `/en/${area}`])],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
