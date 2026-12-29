/* Skills the owner removed from the Tech Stack section. Filtered wherever
   skills are shown or counted so the live CMS/DB list cannot bring them
   back; seed defaults match. Lives in lib (not the client Skills component)
   so the server homepage can count visible skills for the stats card. */
export const REMOVED_SKILLS = new Set([
  "javascript", "js", "tailwind css", "tailwindcss", "tailwind",
  "heroui", "linux", "figma", "vercel", "render", "docker hub",
]);
