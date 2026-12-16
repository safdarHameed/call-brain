export interface VideoGuide {
  title: string;
  description: string;
  url: string;
  duration?: string;
  difficulty?: "EASY" | "INTERMEDIATE" | "ADVANCED";
  thumbnail?: string;
}

export const GUIDES: VideoGuide[] = [
  {
    title: "How to add clients",
    description: "Learn how to onboard new clients to your agency platform and assign them resources.",
    url: "https://player.vimeo.com/video/1152906445?badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1",
    duration: "00:50",
    difficulty: "EASY",
    thumbnail: "/images/guides/add-clients.jpg",
  },
  {
    title: "Adding Team Members",
    description: "Expand your agency by inviting team members and managing their permissions.",
    url: "https://player.vimeo.com/video/1152906490?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1",
    duration: "00:59",
    difficulty: "EASY",
    thumbnail: "/images/guides/add-team.jpg",
  },
  {
    title: "Connecting GHL",
    description: "Seamlessly integrate GoHighLevel to sync contacts and automate workflows.",
    url: "https://player.vimeo.com/video/1152906539?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1",
    duration: "00:56",
    difficulty: "INTERMEDIATE",
    thumbnail: "/images/guides/ghl.jpg",
  },
  {
    title: "Pricing Plans",
    description: "Configure your SaaS pricing tiers and set up subscription models for your clients.",
    url: "https://player.vimeo.com/video/1152906764?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1",
    duration: "02:41",
    difficulty: "ADVANCED",
    thumbnail: "/images/guides/pricing.jpg",
  },
  {
    title: "Vapi & Retell Connection",
    description: "Connect your AI voice providers to enable powerful voice capabilities for your agents.",
    url: "https://player.vimeo.com/video/1152906978?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1",
    duration: "03:14",
    difficulty: "INTERMEDIATE",
    thumbnail: "/images/guides/ai-provider.jpg",
  },
  {
    title: "Whitelabel The App",
    description: "Customize the platform with your brand's logo, colors, and domain for a premium client experience.",
    url: "https://player.vimeo.com/video/1152906578?title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479&autoplay=1",
    duration: "03:34",
    difficulty: "ADVANCED",
    thumbnail: "/images/guides/whitelabel.jpg",
  },
];
