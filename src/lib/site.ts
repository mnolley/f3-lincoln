export const site = {
  name: "F3 Lincoln",
  domain: "f3lincoln.com",
  tagline: "Fitness · Fellowship · Faith",
  city: "Lincoln, Nebraska",
  mission:
    "To plant, grow, and serve small workout groups for men for the invigoration of male community leadership.",
  motto: "Leave no man behind, but leave no man where you find him.",
  // Update when region channels are ready
  slackUrl:
    "https://join.slack.com/t/f3lincoln/shared_invite/zt-45t3jm46u-vjjeCItAh7YF3STHEYn8QA",
  slackLabel: "Join F3 Lincoln on Slack",
  mapUrl: "https://map.f3nation.com/?lat=40.8258&lon=-96.6852&zoom=11",
  nationUrl: "https://f3nation.com/",
  nationStartUrl: "https://f3nation.com/start-here",
  exiconUrl: "https://f3nation.com/exicon",
  lexiconUrl: "https://f3nation.com/lexicon",
  qSourceUrl: "https://f3nation.com/q-source",
  gearUrl: "https://f3gear.com/",
  nearMeUrl: "https://f3near.me/",
  disclaimerUrl: "/disclaimer",
  trademarksUrl: "https://f3nation.com/use-of-f3-trademarks/",
  email: "",
  facebookUrl: "",
  instagramUrl: "",
  /** Official region account on X */
  twitterUrl: "https://x.com/F3Lincoln",
  twitterHandle: "@F3Lincoln",
  /**
   * Optional full-bleed hero video montage (mp4/webm URL or /public path).
   * When empty, the landing page uses the image montage from content/montage.ts.
   */
  heroVideoUrl: "",
} as const;

/** On-site legal notice shown at /disclaimer. */
export const disclaimerNotice =
  "F3 Lincoln, (“F3”) is a peer-led, zero-cost non-profit workout group. F3 makes no representations with regard to the skill level of workout leaders, the safety of the exercises performed during workouts or the hazardousness of the premises upon which workouts are conducted. The men who lead F3 workouts are not paid to do so and no representations of any kind are made by F3 about their skill level. The premises upon which F3 workouts are conducted are not owned or maintained by F3. F3 makes no representations of any kind regarding their safety. Although F3 workouts vary widely in intensity, all F3 workouts tend to be rigorous and are undertaken upon uneven ground during periods of limited visibility. Therefore, there are certain dangers inherent in participating in an F3 workout. Participants must be 18 or older and are assumed to have made their own reasonable decision as to whether they should so participate. Participants under 18 must be accompanied by a father or male legal guardian. F3 disclaims any and all responsibility for any individual’s decision to participate in an F3 workout. By participating in an F3 workout, an individual assumes the risks inherent in doing so. This Disclaimer and Notice is made by F3 on its own behalf and on the behalf and for the benefit of any person leading an F3 workout and/or otherwise acting for the benefit of F3.";

/** Primary nav — logo is Home; Start Here is the /new CTA in the header */
export const nav = [
  { href: "/locations", label: "Schedule" },
  { href: "/leadership", label: "Leadership" },
  { href: "/backblasts", label: "Backblasts" },
] as const;

/** 2nd F (Fellowship) dropdown */
export const secondFMenu: PaxLink[] = [
  {
    label: "Reading Group",
    href: "/2nd-f/reading-group",
    description: "This month’s book, upcoming meetings, and the book vote",
  },
  {
    label: "Admin",
    href: "/2nd-f/admin",
    description: "Schedule, poll, and challenges admin",
  },
];

export type PaxLink = {
  label: string;
  href: string;
  description?: string;
  external?: boolean;
};

export type PaxGroup = {
  title: string;
  links: PaxLink[];
};

/**
 * Pax menu — inspired by F3 Omaha’s PAX dropdown (resources for active PAX / Qs).
 * Internal Lincoln pages + F3 Nation tools.
 */
export const paxMenu: PaxGroup[] = [
  {
    title: "Lincoln",
    links: [
      {
        label: "PAX Stats & Leaderboard",
        href: "/stats",
        description: "Individual stats, top Qs, joiners — password protected",
      },
      {
        label: "Challenges",
        href: "/challenges",
        description: "Join a challenge and log your reps, password protected",
      },
      {
        label: "Photo Gallery",
        href: "/gallery",
        description: "Real stills from @F3Lincoln — password protected",
      },
    ],
  },
  {
    title: "Tools & Lingo",
    links: [
      {
        label: "Exicon (Exercises)",
        href: site.exiconUrl,
        description: "Exercise encyclopedia",
        external: true,
      },
      {
        label: "Lexicon (Lingo)",
        href: site.lexiconUrl,
        description: "F3 terms — AO, QIC, COT, and more",
        external: true,
      },
      {
        label: "Q Source",
        href: site.qSourceUrl,
        description: "Leadership framework for HIMs",
        external: true,
      },
      {
        label: "F3 Nation Map",
        href: site.mapUrl,
        description: "Find AOs near you / Downrange",
        external: true,
      },
      {
        label: "F3Near.me",
        href: site.nearMeUrl,
        description: "Nearby workout finder",
        external: true,
      },
    ],
  },
  {
    title: "Nation & Gear",
    links: [
      {
        label: "F3 Nation",
        href: site.nationUrl,
        description: "National home",
        external: true,
      },
      {
        label: "F3 Gear",
        href: site.gearUrl,
        description: "Shirts, flags, and merch",
        external: true,
      },
      {
        label: "Disclaimer & Notice",
        href: site.disclaimerUrl,
        description: "F3 Lincoln legal notice",
      },
    ],
  },
];

export const threeFs = [
  {
    title: "Fitness",
    body: "Peer-led bootcamp-style beatdowns outdoors. All fitness levels. You versus you — we keep the pack together.",
  },
  {
    title: "Fellowship",
    body: "The real reason men keep posting. Bonds forged in the Gloom, sealed in the Circle of Trust, and lived out beyond the flag.",
  },
  {
    title: "Faith",
    body: "Belief in something larger than yourself — God, family, or the man beside you. Not a church, not a denomination. Open to all men.",
  },
] as const;

export const fiveCorePrinciples = [
  {
    title: "Free of Charge",
    body: "Never a fee to attend a workout. Ever.",
    icon: "/brand/F3_Free.png",
  },
  {
    title: "Open to All Men",
    body: "No matter the man, you are welcome here.",
    icon: "/brand/F3_Opentoall.png",
  },
  {
    title: "Held Outdoors",
    body: "Rain or shine, hot or cold — we are out there.",
    icon: "/brand/F3_RainShine.png",
  },
  {
    title: "Peer Led",
    body: "Men lead men in a rotating fashion. No certification required.",
    icon: "/brand/F3_PeerLed.png",
  },
  {
    title: "Ends with a COT",
    body: "Every workout ends with a Circle of Trust.",
    icon: "/brand/F3_COT.png",
  },
] as const;

/** Role definitions — these are administrative people, not workout styles. */
export const roleDefinitions: Record<string, string> = {
  Nantan: "Regional leader. Owns the overall health, growth, and culture of F3 Lincoln.",
  "Weasel Shaker":
    "Right hand to the Nantan. Helps drive communication, momentum, and day-to-day regional ops.",
  "Site Q":
    "Owner of a specific AO (Area of Operation). Keeps the site planted, welcomes FNGs, and shepherds the local pack.",
  "1st F Q": "Focuses on the Fitness arm — workouts, AO health, and Q development.",
  "2nd F Q": "Focuses on Fellowship — social events, CSAUPs, and connecting the PAX off the asphalt.",
  "3rd F Q": "Focuses on Faith — third-F opportunities and deeper purpose beyond the beatdown.",
  "Comms Q": "Keeps the region informed — Slack, socials, and the website.",
};
