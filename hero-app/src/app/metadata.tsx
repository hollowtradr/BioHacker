import type { Metadata } from "next";

export function generateMetadata(): Metadata {
  return {
    title: {
      template: '%s | Hero',
      default: 'Hero - See Your Hero Form',
    },
    description: "Visualize your optimized future self — physically, mentally, biologically.",
    keywords: ["biohacking", "optimization", "health", "performance", "aesthetics"],
  };
} 