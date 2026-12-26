export const RESUME_LINK = "https://drive.google.com/file/d/1Tl-Rk3PzGutTMBqUW4pap3Og_XXCxw2E/view?usp=sharing";

export const heroContent = {
  name: "Alan Khalili",
  hook: "Every good climb starts with coffee.",
  /** Pays off the hook as the mountain rises, and leads into the first job. */
  story: [
    "Mine started in Knoxville, building software for nonprofits.",
    "Now I'm a software engineer at Capital One.",
  ],
  cue: "Here's the route I took.",
};

export const contactContent = {
  title: "Coffee's on.",
  invite: "Always down to talk over coffee, so reach out!",
  altitude:
    "Water boils at 189°F up here, which is too cool for a decent pour-over. So the espresso machine came along.",
  note: "The contact form is taking a break while I deal with a wave of spam. Email still reaches me just as fast — and I read every one.",
  email: "khalilialan@gmail.com",
  linkedin: "https://linkedin.com/in/alankhalili",
};

export interface ExperienceItem {
  id: string;
  title: string;
  period?: string;
  location?: string;
  description: string;
  link: string;
  /** What is sitting on this problem's ledge in the 3D scene, and why. */
  ledge: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  link: string;
  githubLink?: string;
  ledge: string;
}

export const experiences: ExperienceItem[] = [
  {
    id: "capital-one-tdp",
    ledge: "On the ledge: one ID, verified. Open the vault.",
    title: "Software Engineer, Capital One (TDP)",
    period: "Aug 2026 — Present",
    location: "Plano, TX",
    description:
      "Building backend authentication for identity document verification with Java, Spring Boot, and AWS.",
    link: "https://www.capitalone.com/",
  },
  {
    id: "walmart-intern",
    ledge: "On the ledge: claims in, decisions out, three boosted trees in charge.",
    title: "Software Engineer Intern, Walmart",
    period: "May 2025 — Aug 2025",
    location: "Bentonville, AR",
    description:
      "Built a distributed XGBoost pipeline that automates 10K+ monthly claims at 90% accuracy.",
    link: "https://walmart.com/",
  },
  {
    id: "hack4impact-director",
    ledge: "On the ledge: all thirty of them, doing the wave.",
    title: "Director of Talent Development, Hack4Impact",
    period: "Aug 2025 — May 2026",
    location: "Knoxville, TN",
    description:
      "Led and mentored 30+ developers through weekly workshops on Git, APIs, React, and agile.",
    link: "https://utk.hack4impact.org/",
  },
  {
    id: "hack4impact-engineer",
    ledge: "On the ledge: one small world, four flags, one per nonprofit.",
    title: "Software Engineer (Volunteer), Hack4Impact",
    period: "Aug 2023 — May 2026",
    location: "Knoxville, TN",
    description:
      "Shipped web platforms in Next.js and TypeScript for four nonprofits: Persevere, St. Christopher's, Rigs Without Cigs, and Mission of Hope.",
    link: "https://utk.hack4impact.org/",
  },
  {
    id: "utk-research",
    ledge: "On the ledge: a camera that will not take its eye off the climber.",
    title: "Research Intern, University of Tennessee",
    location: "Knoxville, TN",
    description:
      "Trained computer vision algorithms for shooter identification and tracking.",
    link: "https://www.utk.edu/",
  },
];

/** Bottom of the wall to the top: earliest role first. */
export const climbOrder = [
  "hack4impact-engineer",
  "utk-research",
  "walmart-intern",
  "hack4impact-director",
  "capital-one-tdp",
];

export const projects: ProjectItem[] = [
  {
    id: "geekhack-reimagined",
    ledge: "On the ledge: a working keyboard. Go on, type something.",
    title: "Geekhack, Reimagined",
    description:
      "Rebuilt a keyboard forum with Next.js and Go, raising API throughput 114x over my first version in local load tests.",
    link: "https://geekhack.org/",
    githubLink: "https://github.com/AlanKha/GeekHack-Reimagined",
  },
  {
    id: "st-christophers-fund",
    ledge: "On the ledge: the smallest truck in the fleet. Heart rate: excellent.",
    title: "St. Christopher Truckers Relief Fund",
    description:
      "Brought five health programs for truck drivers into one platform and increased driver engagement.",
    link: "https://truckersfund.org/",
    githubLink: "https://github.com/hack4impact-utk/st-christopher-truckers-relief-fund",
  },
  {
    id: "mission-of-hope",
    ledge: "On the ledge: donations, delivered by rainbow.",
    title: "Donation Management System",
    description:
      "Delivered an inventory system tracking 5,000+ items for a donation center serving families in Rural Appalachia.",
    link: "https://missionofhope.org/",
    githubLink: "https://github.com/hack4impact-utk/mission-of-hope",
  },
];

export const musicContent = {
  title: "My Café",
  description: "A collection of songs that I've been listening to recently.",
  playlistUrl: "https://open.spotify.com/embed/playlist/37i9dQZEVXgvVmcNiRhmag?utm_source=generator&si=425d6a07d649487e",
};

export const menuItems = [
  { href: "/#experience", text: "Experience" },
  { href: "/#projects", text: "Projects" },
  { href: "/#contact", text: "Contact" },
  {
    href: RESUME_LINK,
    text: "Resume",
    isExternal: true,
  },
];

export const footerLinks = [
  {
    href: "https://linkedin.com/in/alankhalili",
    text: "LinkedIn",
  },
  {
    href: "mailto:khalilialan@gmail.com",
    text: "Email",
  },
  {
    href: "https://github.com/alankha",
    text: "GitHub",
  },
  {
    href: "https://www.instagram.com/alan_khalili/",
    text: "Instagram",
  },
];
