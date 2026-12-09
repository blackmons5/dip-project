export default {
  devIndicators: false,
  outputFileTracingIncludes: {
    "/*": ["./assets/**/*"],
    "/api/image": ["./public/practice/*.webp"],
  },
  serverExternalPackages: ["sharp"],
};
