// "Ask about Subham": a resume assistant that runs entirely in the browser.
// No server, no API key, nothing sent anywhere. Every answer below comes from the resume;
// anything not covered gets an honest "not on the resume" and a way to ask him directly.
(() => {
  const MAIL = "subhamraghav9@gmail.com";
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- knowledge: topics ---------------- */
  const T = [
    { id: "intro", q: "Give me the short version", keys: ["who", "who is", "about", "about him", "tell me about him", "about subham", "about himself", "summary", "introduce", "introduction", "short version", "overview", "profile", "background", "himself", "subham", "full stack", "fullstack", "elevator pitch", "tldr", "describe him"],
      a: `<p>Subham is a backend-focused <b>Senior Full Stack Engineer</b> in Bengaluru with <b>5.5 years</b> of experience.</p>
<p>He builds backend services, APIs and data models with Python (Django, FastAPI), Node.js and AWS, and ships the React and React Native apps on top. His focus is consistency, fault tolerance and performance: payments that reconcile, ledgers, access control.</p>
<p>He led a 6-engineer team that shipped 8 production platforms, and built systems serving 10K+ monthly active users.</p>`,
      next: ["exp", "stack", "projects"] },

    { id: "years", q: "How many years of experience?", keys: ["years", "how long", "experience level", "seniority", "senior", "how experienced", "total experience", "yoe", "gap", "career gap", "since when", "fresher", "junior"],
      a: `<p><b>5.5 years</b>, all in full stack roles with a backend lean, starting September 2021.</p>
<ul><li>VOX India: Senior Software Developer (Jul 2026–now)</li><li>Delimp Technologies: Senior Full Stack Engineer & Team Lead (Oct 2024–Jun 2026)</li><li>Unicorn Tech Media: Full Stack Developer (Nov 2022–Jul 2024)</li><li>Simply Logistics: Full Stack Developer (Sep 2021–Oct 2022)</li></ul>`,
      next: ["lead", "vox", "delimp"] },

    { id: "exp", q: "Walk me through his experience", keys: ["experience", "work history", "career", "jobs", "companies", "worked at", "previous roles", "employment", "roles", "timeline", "where has he worked", "work experience", "walk me through"],
      a: `<p>Four teams over 5.5 years:</p>
<ul><li><b>VOX India</b> (2026–now): built the VPL Installer Rewards app end to end and ran its nationwide pilot with ~4,000 installers.</li>
<li><b>Delimp Technologies</b> (2024–2026): led 6 developers and shipped 8 platforms across AI, CRM and fintech.</li>
<li><b>Unicorn Tech Media</b> (2022–2024): Node.js, Express and AWS AppSync services with REST and GraphQL APIs.</li>
<li><b>Simply Logistics</b> (2021–2022): real-time shipment dashboards over WebSockets, plus JWT auth.</li></ul>`,
      next: ["vox", "delimp", "unicorn"] },

    { id: "vox", q: "What does he do at VOX India?", keys: ["vox", "current", "currently", "now", "present", "installer", "vpl", "rewards", "pilot", "govo", "poddar", "current job", "current role"],
      a: `<p><b>Senior Software Developer, VOX India</b> (Bengaluru, Jul 2026–present).</p>
<ul><li>Built the <b>VPL Installer Rewards</b> app end to end (React Native, AWS backend, S3) for installers of VOX wall panels across India.</li>
<li>Led the nationwide pilot to completion: <b>~4,000 installers</b>, ~1,000 teams, <b>~12,000 submissions</b>.</li>
<li>RBAC separating installers, internal admins and the review team; submission and review workflows used by 3 admins (including the CEO) and ~30 support staff.</li>
<li>Admin dashboards whose pilot metrics picked the three campaign champions.</li>
<li>Built VOXIndia.co and PoddarPipes.com, and owns production and server operations across VOXIndia.co, GOVO.life and PoddarPipes.com.</li></ul>`,
      next: ["mobile", "aws", "delimp"] },

    { id: "delimp", q: "What did he lead at Delimp?", keys: ["delimp", "noida", "team lead", "8 platforms", "eight platforms", "microservices team"],
      a: `<p><b>Senior Full Stack Engineer & Team Lead, Delimp Technologies</b> (Noida, Oct 2024–Jun 2026).</p>
<ul><li>Led <b>6 developers</b>: architecture, sprint planning and delivery of <b>8 production platforms</b> across AI, CRM and fintech.</li>
<li>REST microservices for multi-role provisioning and workflow lifecycles, with API contracts and versioning that other engineers built on.</li>
<li>Cut production failures by <b>over 30%</b> and API response times by <b>up to 25%</b>.</li>
<li>Event-driven backends on Supabase edge functions, DB triggers and Node.js; Python cron sync between WooCommerce and a warehouse system (2 apps, 50+ SKUs).</li>
<li>JWT + RBAC across services; integrations with Stripe, HubSpot, Google Drive and ASIC government APIs.</li></ul>`,
      next: ["lead", "reliability", "payments"] },

    { id: "unicorn", q: "What did he do at Unicorn Tech Media?", keys: ["unicorn", "gurugram", "gurgaon", "tech media"],
      a: `<p><b>Full Stack Software Developer, Unicorn Tech Media</b> (Gurugram, Nov 2022–Jul 2024).</p>
<ul><li>Built and maintained apps on Node.js, Express and AWS AppSync, designing and consuming REST and GraphQL APIs for data-heavy modules.</li>
<li>Optimised service calls, caching, payload sizes, queries and data models.</li>
<li>Contributed to microservice architecture decisions, production deployments and cross-team troubleshooting.</li></ul>`,
      next: ["simply", "backend", "exp"] },

    { id: "simply", q: "And at Simply Logistics?", keys: ["simply", "logistics", "first job", "shipment", "new delhi", "delhi"],
      a: `<p><b>Full Stack Software Developer, Simply Logistics</b> (New Delhi, Sep 2021–Oct 2022).</p>
<ul><li>Real-time WebSocket updates in dashboards tracking the shipment lifecycle.</li>
<li>JWT authentication and rate-limited API access.</li>
<li>Made data rendering <b>20% faster</b> through optimised queries.</li>
<li>Worked with product and QA on structured testing and regression checks.</li></ul>`,
      next: ["exp", "security", "stack"] },

    { id: "lead", q: "Has he led a team?", keys: ["lead", "led", "team", "leader", "leadership", "manage", "managed", "management", "mentor", "mentored", "team size", "people manager", "sprint", "code review", "code reviews", "agile", "scrum", "kanban", "hands on"],
      a: `<p>Yes. At Delimp Technologies he led a team of <b>6 developers</b> and owned architecture, sprint planning and delivery of <b>8 production platforms</b> built from scratch.</p>
<p>He ran code reviews, owned services across the whole lifecycle (design to monitoring and incidents), and mentored engineers on microservices, secure API design and event-driven architecture. At VOX India he led the installer pilot to completion.</p>`,
      next: ["delimp", "reliability", "hire"] },

    { id: "projects", q: "What are his best projects?", keys: ["projects", "project", "built", "portfolio", "side project", "best work", "proud", "showcase", "what has he built"],
      a: `<ul><li><b>BetterNotes AI</b>: credit-based AI SaaS, 10K+ MAU, 50K+ AI operations/month; Stripe webhooks cut payment inconsistencies by over 90%.</li>
<li><b>Business Registrations Australia</b>: 5,000+ registrations/month on ASIC government APIs at a ~99% success rate.</li>
<li><b>VPL Installer Rewards</b>: React Native app for a ~4,000-installer nationwide pilot.</li>
<li><b>Daily Equity Community</b>: solo-built Android app with paid plans, live market calls and 9 Supabase edge functions.</li>
<li><b>Real-time chat app</b>: Django Channels, Redis, PostgreSQL, React (open source).</li></ul>`,
      next: ["betternotes", "bra", "dailyequity"] },

    { id: "betternotes", q: "Tell me about BetterNotes AI", keys: ["betternotes", "better notes", "credit", "credits", "ai saas", "notes"],
      a: `<p><b>BetterNotes AI</b> (2025; React, Supabase, PHP, Stripe): a credit-based AI SaaS handling <b>10K+ monthly active users</b> and <b>50K+ AI operations a month</b>.</p>
<ul><li>Credits are kept as a ledger, enforced with DB triggers and edge functions so usage always matches what was paid.</li>
<li>Stripe webhook infrastructure for real-time credit issuance, reconciliation and retry-safe processing, which cut payment inconsistencies by <b>over 90%</b>.</li></ul>`,
      next: ["payments", "ai", "projects"] },

    { id: "bra", q: "Tell me about Business Registrations Australia", keys: ["business registrations", "australia", "asic", "registration", "registrations", "government", "braintree"],
      a: `<p><b>Business Registrations Australia</b> (2025; Next.js, PHP, AWS Amplify, S3): a registration platform on ASIC government APIs.</p>
<ul><li>Automates <b>5,000+ registrations a month</b> at a <b>~99% success rate</b> through schema validation, retry pipelines and real-time status sync.</li>
<li>Multi-step onboarding with Stripe and Braintree payments tracked by webhooks.</li>
<li>Cut manual processing by <b>80–90%</b> and raised form completion by <b>~30%</b>.</li></ul>`,
      next: ["payments", "reliability", "projects"] },

    { id: "dailyequity", q: "Tell me about Daily Equity", keys: ["daily equity", "equity", "sebi", "stock", "stocks", "trading app", "cashfree", "android app", "f&o"],
      a: `<p><b>Daily Equity Community</b> (2026; React Native, Expo, Supabase, Cashfree): an Android app he built solo for a SEBI-registered research analyst, prepared for Google Play release.</p>
<ul><li>Paid plans, real-time stock and F&O calls, private analyst chat, and an owner console for posting and marking results.</li>
<li>Supabase backend with row-level security and <b>9 edge functions</b>: payments, signature-verified Cashfree webhooks, refunds, KYC and push notifications.</li>
<li>Backed by <b>40 unit tests</b> on pricing and plan lifecycle.</li></ul>`,
      next: ["mobile", "payments", "projects"] },

    { id: "chatapp", q: "Is any of his code public?", keys: ["github", "open source", "public code", "chat app", "chat application", "code sample", "his code", "see his code", "code", "repo", "sample work", "source code", "repository", "django channels"],
      a: `<p>Yes. His <b>real-time chat app</b> is public at <a href="https://github.com/Shubhamraghav15/chat-app" target="_blank" rel="noopener">github.com/Shubhamraghav15/chat-app</a>.</p>
<p>It's built with Django Channels, Redis, PostgreSQL and React: JWT-authenticated WebSockets, unread notifications, 15 automated tests and CI on GitHub Actions. Most of his other work is private client code.</p>`,
      next: ["backend", "testing", "projects"] },

    { id: "other", q: "Any freelance or other work?", keys: ["freelance", "other projects", "booking", "paragliding", "payload", "reyoonite", "klara", "astrology", "91astrology", "giz", "gizmo", "rescue", "recovery"],
      a: `<ul><li><b>Booking platform recovery</b> (freelance): restored a paragliding booking platform (TypeScript, Next.js, Payload CMS) in 2 days after AI-generated changes broke it. He fixed double pilot assignment, a post-payment 404 and geo-matching between bookings and pilots.</li>
<li><b>Reyoonite / Klara</b> (2025): ledger-based group payments and donation reconciliation on Stripe webhooks (inconsistencies down over 90%); HubSpot automation cut operational overhead by ~70%.</li>
<li><b>91Astrology</b> (2024): AppSync GraphQL APIs for 1,000+ concurrent connections, and payments handling 10,000+ transactions a month.</li>
<li><b>Giz Next</b> (2022): modules serving 500K+ monthly views; queries 40% faster through indexing.</li></ul>`,
      next: ["payments", "projects", "contact"] },

    { id: "stack", q: "What's his tech stack?", keys: ["stack", "tech stack", "technologies", "tech", "tools", "skills", "languages", "frameworks", "skill set", "skillset", "what does he use"],
      a: `<ul><li><b>Backend:</b> Python (Django, Django Channels, FastAPI), Node.js, TypeScript, NestJS, Express, PHP; REST, GraphQL (AppSync), WebSockets, webhooks</li>
<li><b>Frontend & mobile:</b> React, React Native, Expo, Next.js, Redux</li>
<li><b>Data:</b> PostgreSQL, MongoDB, MySQL, Redis, Supabase</li>
<li><b>Cloud & ops:</b> AWS (EC2, S3, Lambda, AppSync, Amplify), Docker, GitHub Actions CI/CD</li>
<li><b>Security:</b> JWT, RBAC, Auth0</li>
<li><b>Testing:</b> Jest, Mocha, Chai, Postman</li></ul>
<p>Ask about any one, like "has he used Redis?", to see where he used it.</p>`,
      next: ["backend", "aws", "mobile"] },

    { id: "backend", q: "How strong is he on backend?", keys: ["backend", "back end", "server side", "api", "apis", "api design", "rest", "microservice", "microservices", "service layer", "architecture", "architect", "system design", "distributed", "design patterns", "integrations", "integration", "third party"],
      a: `<p>Backend is his core. He designs reusable service layers, API contracts and versioning, and event-driven workflows.</p>
<ul><li>REST microservices at Delimp that other engineers built on across products.</li>
<li>Event-driven backends on Supabase edge functions, DB triggers and Node.js.</li>
<li>Idempotency, retries with backoff, reconciliation and ledger-based consistency for anything involving money.</li>
<li>Languages: Python (Django, FastAPI), Node.js/TypeScript (Express, NestJS), PHP.</li></ul>`,
      next: ["reliability", "payments", "data"] },

    { id: "frontend", q: "Does he do frontend?", keys: ["frontend", "front end", "ui", "react", "nextjs", "redux", "web app", "dashboard", "dashboards", "client side"],
      a: `<p>Yes. He ships end-to-end features in <b>React</b> and <b>Next.js</b> (with Redux), including multi-step flows, role-based UIs and admin dashboards.</p>
<p>Examples: the BetterNotes AI app (React), the Business Registrations Australia onboarding (Next.js), the VOX admin dashboards, and shipment dashboards at Simply Logistics.</p>`,
      next: ["mobile", "backend", "projects"] },

    { id: "mobile", q: "Mobile / React Native experience?", keys: ["mobile", "react native", "expo", "android", "ios", "app store", "play store", "mobile app"],
      a: `<p>Yes, two production apps in <b>React Native</b>:</p>
<ul><li><b>VPL Installer Rewards</b> (VOX India): built end to end, used in a nationwide pilot by ~4,000 installers with ~12,000 submissions.</li>
<li><b>Daily Equity Community</b> (Expo + Supabase): built solo, with paid plans, real-time calls, chat and push notifications.</li></ul>`,
      next: ["vox", "dailyequity", "frontend"] },

    { id: "payments", q: "Payments and fintech experience?", keys: ["payments", "payment", "stripe", "fintech", "ledger", "billing", "webhook", "webhooks", "reconciliation", "transactions", "money", "refunds", "finance", "financial"],
      a: `<p>Payments are a specialty. He builds money flows that don't double-charge and always reconcile.</p>
<ul><li><b>Stripe:</b> BetterNotes AI (credit issuance, reconciliation; inconsistencies down over 90%), Reyoonite/Klara group payments, Delimp's ledger-based tracking.</li>
<li><b>Stripe + Braintree:</b> Business Registrations Australia.</li>
<li><b>Cashfree:</b> signature-verified webhooks and refunds in Daily Equity.</li>
<li><b>91Astrology:</b> payments handling 10,000+ transactions a month.</li></ul>
<p>The pattern: webhooks verified and deduplicated by event ID, ledger entries instead of balances, retry-safe processing.</p>`,
      next: ["betternotes", "reliability", "hire"] },

    { id: "reliability", q: "Reliability and performance wins?", keys: ["reliability", "reliable", "performance", "optimize", "optimise", "optimization", "optimisation", "fault", "fault tolerant", "scalable", "scalability", "latency", "speed", "faster", "idempotency", "idempotent", "retries", "incident", "incidents", "uptime", "monitoring", "on call", "production issues", "debugging", "bugs", "consistency", "consistent", "data integrity", "correctness", "double charge"],
      a: `<ul><li>Production failures cut by <b>over 30%</b> at Delimp through validation, retries and fault-tolerant design.</li>
<li>API response times improved by <b>up to 25%</b> (Delimp), and performance improved 25% on 91Astrology.</li>
<li>Data rendering <b>20% faster</b> at Simply Logistics; queries <b>40% faster</b> through indexing on Giz Next.</li>
<li>A <b>~99% success rate</b> on 5,000+ monthly government registrations via retry pipelines.</li>
<li>Owns monitoring and incident resolution for the services he ships.</li></ul>`,
      next: ["backend", "data", "payments"] },

    { id: "data", q: "Which databases does he know?", keys: ["database", "databases", "db", "sql", "nosql", "data model", "data modeling", "schema", "indexing", "query", "queries"],
      a: `<p><b>PostgreSQL, MongoDB (Mongoose), MySQL, Redis</b> and <b>Supabase</b> (row-level security, DB triggers, edge functions).</p>
<p>He does the data modelling, schema validation, indexing and query optimisation himself. One example: 40% faster queries on Giz Next through indexing.</p>`,
      next: ["backend", "reliability", "stack"] },

    { id: "aws", q: "Cloud and DevOps experience?", keys: ["aws", "cloud", "devops", "deploy", "deployment", "docker", "ci", "cd", "cicd", "ci/cd", "github actions", "infrastructure", "serverless", "lambda", "s3", "ec2", "amplify", "appsync", "server"],
      a: `<ul><li><b>AWS:</b> EC2, S3, Lambda, AppSync, Amplify and Serverless. The VOX app runs on AWS with S3, AppSync powered the APIs at Unicorn and 91Astrology, and Business Registrations Australia runs on Amplify and S3.</li>
<li><b>Docker</b> and <b>GitHub Actions CI/CD</b>, set up with DevOps at Delimp and running CI on his chat app.</li>
<li>Owns production and server operations for three VOX web properties.</li></ul>`,
      next: ["reliability", "backend", "vox"] },

    { id: "security", q: "Auth and security experience?", keys: ["security", "secure", "auth", "authentication", "authorization", "jwt", "rbac", "roles", "permissions", "access control", "auth0", "oauth", "session", "rate limit", "rate limiting", "kyc"],
      a: `<ul><li><b>JWT authentication and RBAC</b> designed and enforced across platform services at Delimp, plus multi-role provisioning with approval workflows.</li>
<li>RBAC separating installers, admins and reviewers in the VOX app.</li>
<li>Credit-based access control enforced at the database level for AI platforms.</li>
<li>Row-level security in Supabase, Auth0, secure sessions, and rate-limited APIs (Simply Logistics).</li></ul>`,
      next: ["backend", "payments", "stack"] },

    { id: "testing", q: "How does he approach testing?", keys: ["test", "tests", "testing", "qa", "jest", "mocha", "chai", "postman", "unit test", "quality", "regression", "tdd"],
      a: `<p>He tests with <b>Jest, Mocha, Chai</b> and <b>Postman</b>, plus regression testing with QA.</p>
<ul><li>40 unit tests on pricing and plan lifecycle in Daily Equity.</li>
<li>15 automated tests with CI on GitHub Actions in his chat app.</li>
<li>Structured regression validation with product and QA at Simply Logistics.</li></ul>`,
      next: ["reliability", "chatapp", "stack"] },

    { id: "ai", q: "Has he worked on AI products?", keys: ["ai", "artificial intelligence", "llm", "gpt", "openai", "machine learning", "ml", "genai", "generative"],
      a: `<p>Yes, on the product and platform side. <b>BetterNotes AI</b> is a credit-based AI SaaS with 10K+ monthly users and 50K+ AI operations a month, and he built credit-based access control for AI platforms at Delimp.</p>
<p>His work there is the backend: usage metering, credit accounting, payments and access. Training ML models isn't on his resume.</p>`,
      next: ["betternotes", "payments", "delimp"] },

    { id: "education", q: "Where did he study?", keys: ["education", "degree", "college", "university", "study", "studied", "btech", "b.tech", "graduate", "graduation", "aktu", "qualification"],
      a: `<p><b>B.Tech in Computer Science</b> from Dr. A. P. J. Abdul Kalam Technical University (AKTU), Noida, 2017–2021.</p>
<p>He led a team to 2nd place in an inter-college drone competition and contributed to the Student Council.</p>`,
      next: ["exp", "intro", "contact"] },

    { id: "hire", q: "Why should we hire him?", keys: ["why hire", "hire", "strength", "strengths", "fit", "stand out", "unique", "good at", "best at", "value", "why him", "pitch", "startup", "is he good", "rate him", "recommend", "worth", "superpower", "should we", "compare", "candidates", "better than"],
      a: `<ul><li><b>Backend depth where it matters:</b> payments, ledgers, access control and integrations that have to be correct, with results like 90% fewer payment inconsistencies and a ~99% success rate on government APIs.</li>
<li><b>Ships the whole product:</b> APIs and data models through to React and React Native apps.</li>
<li><b>Proven lead:</b> 6 engineers, 8 production platforms, plus a nationwide pilot run to completion.</li>
<li><b>Owns it in production:</b> monitoring, incidents, performance (failures down 30%+, APIs up to 25% faster).</li></ul>`,
      next: ["contact", "projects", "lead"] },

    { id: "location", q: "Where is he based? Remote?", keys: ["location", "based", "where", "city", "bengaluru", "bangalore", "remote", "relocate", "relocation", "onsite", "on site", "hybrid", "office", "wfh", "work from home", "abroad", "visa", "timezone", "time zone", "lives"],
      a: `<p>He's based in <b>Bengaluru</b> and open to senior backend and full stack roles in Bengaluru or remote.</p>`,
      next: ["availability", "contact", "intro"] },

    { id: "availability", q: "Is he open to new roles?", keys: ["available", "availability", "open to", "looking", "job search", "notice", "notice period", "join", "joining", "start date", "when can", "opportunities", "hiring", "freelance work", "contract", "part time", "full time", "immediate", "switch", "job change", "weekends", "overtime", "shift", "night shift"],
      a: `<p>Yes, he's open to <b>senior backend and full stack roles</b>.</p>
<p>For notice period, start date and other specifics, email him: <a href="mailto:${MAIL}">${MAIL}</a>. Email gets the fastest reply.</p>`,
      next: ["contact", "hire", "location"] },

    { id: "salary", q: "What are his salary expectations?", keys: ["salary", "ctc", "compensation", "package", "expected ctc", "expectation", "expectations", "lpa", "hourly rate", "day rate", "how much does he charge", "budget"],
      a: `<p>That's best discussed with him directly. Email <a href="mailto:${MAIL}">${MAIL}</a> and he'll reply quickly.</p>`,
      next: ["contact", "availability"] },

    { id: "contact", q: "How do I reach him?", keys: ["contact", "reach", "email", "mail", "phone", "call", "number", "linkedin", "connect", "talk", "message", "get in touch", "interview", "schedule"],
      a: `<ul><li><b>Email:</b> <a href="mailto:${MAIL}">${MAIL}</a> (fastest)</li>
<li><b>Phone:</b> <a href="tel:+919582044111">+91 95820 44111</a></li>
<li><b>LinkedIn:</b> <a href="https://www.linkedin.com/in/shubham-raghav1999" target="_blank" rel="noopener">shubham-raghav1999</a></li>
<li><b>GitHub:</b> <a href="https://github.com/Shubhamraghav15" target="_blank" rel="noopener">Shubhamraghav15</a></li></ul>`,
      next: ["resume", "availability"] },

    { id: "resume", q: "Can I get his resume?", keys: ["resume", "cv", "pdf", "download"],
      a: `<p>Here it is: <a href="assets/Subham-Raghav-Resume.pdf" download>download the resume (PDF)</a>. It's also linked at the top right of the page.</p>`,
      next: ["contact", "intro"] },

    { id: "impact", q: "What are his biggest results?", keys: ["impact", "impressive", "highlights", "achievement", "achievements", "accomplishment", "accomplishments", "metrics", "numbers", "results", "biggest", "how many users", "users", "mau", "traffic", "scale", "proudest", "wins"],
      a: `<ul><li><b>10K+ monthly users</b> and <b>50K+ AI operations a month</b> on BetterNotes AI.</li>
<li><b>5,000+ government registrations a month</b> at a <b>~99% success rate</b> (Business Registrations Australia).</li>
<li><b>~4,000 installers</b> and ~12,000 submissions in VOX's nationwide pilot.</li>
<li><b>8 production platforms</b> shipped while leading 6 engineers.</li>
<li>Payment inconsistencies down <b>over 90%</b>, production failures down <b>over 30%</b>, APIs up to <b>25% faster</b>, manual processing down <b>80–90%</b>.</li>
<li><b>500K+ monthly views</b> on Giz Next modules; <b>10,000+ transactions a month</b> on 91Astrology.</li></ul>`,
      next: ["hire", "projects", "reliability"] },

    { id: "domains", q: "Which industries has he worked in?", keys: ["domain", "domains", "industry", "industries", "sector", "sectors", "healthcare", "health", "banking", "insurance", "edtech", "retail", "saas", "b2b", "b2c", "enterprise", "manufacturing", "media", "crm", "ecommerce", "e commerce", "international", "clients", "global", "overseas", "foreign"],
      a: `<ul><li><b>Fintech & payments:</b> Stripe, Braintree and Cashfree flows, ledgers, and an app for a SEBI-registered research analyst.</li>
<li><b>AI SaaS:</b> BetterNotes AI and credit-based AI platforms at Delimp.</li>
<li><b>CRM & e-commerce:</b> HubSpot integrations and WooCommerce-to-warehouse sync.</li>
<li><b>Government services:</b> ASIC business registrations in Australia.</li>
<li><b>Logistics:</b> shipment tracking at Simply Logistics.</li>
<li><b>Consumer & manufacturing:</b> VOX's installer rewards programme, plus astrology and media platforms.</li>
<li><b>Outside India:</b> Business Registrations Australia, built on Australian (ASIC) government APIs.</li></ul>
<p>Healthcare, banking and insurance aren't on his resume.</p>`,
      next: ["payments", "ai", "exp"] },

    { id: "soft", q: "How does he work with others?", keys: ["communicator", "communication", "soft skills", "team player", "collaboration", "collaborate", "stakeholders", "cross functional", "teamwork", "attitude", "work style", "culture"],
      a: `<p>From his resume:</p>
<ul><li>Led 6 developers through sprint planning, code reviews and delivery at Delimp, and mentored engineers on microservices, secure API design and event-driven architecture.</li>
<li>Worked with product and QA teams on structured testing and regression validation (Simply Logistics), and with DevOps on Docker-based CI/CD.</li>
<li>Contributed to architecture decisions and cross-team troubleshooting at Unicorn Tech Media.</li>
<li>Ran VOX's pilot with 3 admins (including the CEO) and ~30 support staff.</li></ul>
<p>For a real sense of how he communicates, talk to him: <a href="mailto:${MAIL}">${MAIL}</a>.</p>`,
      next: ["lead", "behaviour", "contact"] },

    { id: "behaviour", q: "How does he handle hard problems?", keys: ["weakness", "weaknesses", "failure", "failed", "mistake", "mistakes", "conflict", "challenge", "challenges", "challenging", "hardest", "difficult", "pressure", "deadline", "deadlines", "disagree", "problem solving", "tough", "stress", "crisis"],
      a: `<p>Interview-style questions like that are best asked to him directly. One real example from his resume:</p>
<p><b>Booking platform recovery:</b> a paragliding booking platform broke after AI-generated changes. He restored it in <b>2 days</b>, eliminating double pilot assignment, fixing a post-payment 404 and rebuilding geo-matching between bookings and pilots.</p>
<p>At Delimp he also cut production failures by over 30% through validation, retries and fault-tolerant design.</p>`,
      next: ["reliability", "lead", "contact"] },

    { id: "certs", q: "Any certifications or awards?", keys: ["certification", "certifications", "certified", "certificate", "certificates", "course", "courses", "award", "awards", "hackathon", "competition"],
      a: `<p>No certifications are listed on his resume.</p>
<p>From college: he led a team to <b>2nd place in an inter-college drone competition</b> and contributed to the Student Council (B.Tech CS, AKTU, 2017–2021).</p>`,
      next: ["education", "impact", "exp"] },

    { id: "bot", q: "Who am I talking to?", keys: ["are you a bot", "are you ai", "are you human", "are you real", "who are you", "what are you", "chatgpt", "who made you", "who built you", "how do you work", "is this ai", "are you subham", "talking to", "bot", "robot", "assistant"],
      a: `<p>I'm a small language model trained only on Subham's resume. I work out what you're asking, then reply with answers written from his resume. I don't generate free text, so I can't make anything up.</p><p>I run entirely in your browser: nothing you type is sent anywhere.</p>
<p>For anything I can't answer, email him at <a href="mailto:${MAIL}">${MAIL}</a>.</p>`,
      next: ["intro", "stack", "contact"] },

    { id: "site", q: "How was this site built?", keys: ["this site", "this website", "this portfolio", "website built", "site built", "built this", "made this", "how is this site", "how was this", "gsap", "animations"],
      a: `<p>It's a static site with no build step: hand-written HTML, CSS and JavaScript, with GSAP and ScrollTrigger for the animations, hosted on GitHub Pages.</p>
<p>This assistant is an intent classifier he trained on his own resume (word and character n-gram features, softmax regression), running in your browser with no server.</p>
<p>There's also a night-drive version, with a city rendered in Blender, at <a href="noir/">/noir/</a>.</p>`,
      next: ["frontend", "projects", "intro"] },

    { id: "personal", q: "Anything outside work?", keys: ["age", "how old", "married", "wife", "girlfriend", "family", "religion", "caste", "kids", "children", "hobbies", "hobby", "birthday", "born", "height", "personal", "single", "dating", "parents", "hometown", "native place", "free time", "fun", "interests", "languages does he speak", "speak"],
      a: `<p>I stick to Subham's professional background, so I can't help with personal questions.</p>
<p>The one non-work item on his resume: he led a college team to 2nd place in an inter-college drone competition.</p>`,
      next: ["intro", "projects", "contact"] },

    { id: "offtopic", q: "Something else", keys: ["weather", "joke", "news", "cricket", "football", "movie", "movies", "song", "music", "recipe", "food", "politics", "election", "capital of", "who won", "meaning of life", "write me", "write a", "poem", "homework", "solve", "calculate"],
      a: `<p>That's outside what I know. I only cover Subham's work: experience, projects, stack and how to reach him.</p>`,
      next: ["intro", "projects", "stack"] },

    { id: "abuse", q: "Not helpful", keys: ["stupid", "idiot", "dumb", "useless", "fuck", "shit", "sucks", "hate", "bad bot", "trash", "worst", "garbage"],
      a: `<p>Sorry this isn't helping. I only know his resume, so specific questions work best. You can also reach him directly at <a href="mailto:${MAIL}">${MAIL}</a>.</p>`,
      next: ["intro", "exp", "contact"] },

    { id: "hello", q: "Hi", keys: ["hi", "hello", "hey", "heya", "yo", "hola", "namaste", "good morning", "good evening", "good afternoon", "sup"],
      a: `<p>Hi! Ask me anything about Subham's experience, projects or tech stack.</p>`,
      next: ["intro", "exp", "stack"] },

    { id: "thanks", q: "Thanks", keys: ["thanks", "thank you", "thx", "ty", "cheers", "appreciate", "bye", "goodbye", "see you"],
      a: `<p>Glad that helped. If you'd like to talk to Subham himself: <a href="mailto:${MAIL}">${MAIL}</a>.</p>`,
      next: ["contact", "resume"] },
  ];
  const byId = Object.fromEntries(T.map((t) => [t.id, t]));

  /* ---------------- knowledge: technologies, and where each was used ---------------- */
  const TECH = [
    ["Python", ["python"], "Core backend language: Python sync jobs (cron) linking WooCommerce to a warehouse system at Delimp, 91Astrology, and Django for his chat app."],
    ["Django", ["django"], "Used with Django Channels for his real-time chat app (WebSockets, Redis, PostgreSQL); part of his core backend stack."],
    ["Django Channels", ["django channels", "channels"], "Real-time chat app: JWT-authenticated WebSockets with Redis and PostgreSQL."],
    ["FastAPI", ["fastapi", "fast api"], "Listed in his core backend stack alongside Django."],
    ["Node.js", ["node", "nodejs", "node js"], "Node.js microservices at Delimp, Node + Express + AppSync at Unicorn Tech Media, and 91Astrology."],
    ["TypeScript", ["typescript", "ts"], "Used across his Node work and in the freelance booking-platform recovery (TypeScript, Next.js, Payload CMS)."],
    ["JavaScript", ["javascript", "js", "es6"], "Throughout his Node.js, React and React Native work since 2021."],
    ["NestJS", ["nestjs", "nest"], "Listed in his backend stack."],
    ["Express", ["express", "expressjs"], "Node + Express services at Unicorn Tech Media."],
    ["PHP", ["php"], "BetterNotes AI and Business Registrations Australia backends."],
    ["GraphQL", ["graphql", "gql"], "AWS AppSync GraphQL APIs at Unicorn Tech Media, and on 91Astrology for 1,000+ concurrent connections."],
    ["AWS AppSync", ["appsync"], "GraphQL APIs at Unicorn Tech Media and 91Astrology."],
    ["REST APIs", ["rest", "restful"], "REST microservices with API contracts and versioning at Delimp; REST at Unicorn."],
    ["WebSockets", ["websocket", "websockets", "socket", "sockets", "socketio", "real time", "realtime"], "Live shipment dashboards at Simply Logistics and his JWT-authenticated chat app."],
    ["React", ["react", "reactjs", "react js"], "BetterNotes AI, his chat app's frontend, and admin dashboards; ships end-to-end React features."],
    ["React Native", ["react native", "rn"], "VPL Installer Rewards at VOX India (~4,000 installers) and the Daily Equity Android app."],
    ["Expo", ["expo"], "The Daily Equity Community app."],
    ["Next.js", ["nextjs", "next js"], "Business Registrations Australia and the paragliding booking-platform recovery."],
    ["Redux", ["redux"], "Part of his React toolkit for state management."],
    ["PostgreSQL", ["postgres", "postgresql", "psql"], "His chat app, plus Supabase-backed products (BetterNotes AI, Daily Equity) with triggers and row-level security."],
    ["MongoDB", ["mongo", "mongodb", "mongoose"], "MongoDB with Mongoose: data modelling, schema validation and indexing."],
    ["MySQL", ["mysql"], "Part of his data stack, alongside PostgreSQL and MongoDB."],
    ["Redis", ["redis", "cache", "caching"], "Redis powers his real-time chat app; caching work at Unicorn Tech Media."],
    ["Supabase", ["supabase", "edge function", "edge functions", "rls", "row level security"], "BetterNotes AI (triggers + edge functions for credits), Delimp's event-driven backends, and Daily Equity (RLS, 9 edge functions)."],
    ["AWS", ["aws", "amazon web services", "ec2", "s3", "lambda", "amplify", "serverless", "cloud"], "EC2, S3, Lambda, AppSync, Amplify, Serverless: the VOX app backend, Unicorn's AppSync APIs, and Business Registrations Australia on Amplify + S3."],
    ["Docker", ["docker", "container", "containers"], "Docker-based CI/CD with DevOps at Delimp."],
    ["CI/CD", ["github actions", "cicd", "ci cd", "ci pipeline", "deployment pipeline"], "GitHub Actions CI on his chat app; Docker-based CI/CD at Delimp."],
    ["Stripe", ["stripe"], "BetterNotes AI, Business Registrations Australia, Reyoonite/Klara and Delimp, all with webhook-driven, ledger-based tracking."],
    ["Braintree", ["braintree"], "Business Registrations Australia, alongside Stripe."],
    ["Cashfree", ["cashfree"], "Daily Equity: signature-verified Cashfree webhooks and refunds."],
    ["HubSpot", ["hubspot", "crm"], "HubSpot CRM integration at Delimp, and workflow automation on Reyoonite/Klara (~70% less overhead)."],
    ["WooCommerce", ["woocommerce", "wordpress", "ecommerce", "e commerce"], "Python cron sync between WooCommerce and a third-party warehouse system at Delimp (2 apps, 50+ SKUs)."],
    ["Payload CMS", ["payload", "cms"], "The paragliding booking-platform recovery."],
    ["JWT", ["jwt", "json web token", "token"], "JWT auth across Delimp services, at Simply Logistics, and for WebSockets in his chat app."],
    ["Auth0", ["auth0"], "Listed in his security toolkit."],
    ["Jest", ["jest", "mocha", "chai", "postman"], "Jest, Mocha, Chai and Postman for API and unit testing; 40 unit tests in Daily Equity."],
    ["Microservices", ["microservices", "microservice", "event driven", "queue", "async", "asynchronous", "message queue"], "REST microservices and event-driven backends at Delimp; microservice decisions at Unicorn."],
    ["Cron & sync jobs", ["cron", "cron jobs", "cronjob", "sync job", "sync jobs", "etl", "data pipeline", "data pipelines", "scheduled jobs", "background jobs"], "Python sync jobs scheduled via cron that keep WooCommerce and a third-party warehouse system consistent (2 apps, 50+ SKUs) at Delimp, plus retry pipelines for 5,000+ monthly ASIC registrations."],
    ["SQL", ["sql"], "PostgreSQL and MySQL: data modelling, indexing and query optimisation (40% faster queries on Giz Next, 20% faster rendering at Simply Logistics)."],
    ["HTML & CSS", ["html", "css", "html5", "css3"], "Not listed by name on his resume, but they underpin all his React and Next.js frontend work."],
    ["Git", ["git", "version control"], "Not listed by name on his resume; his public code is on GitHub and he runs CI with GitHub Actions."],
    ["Linux", ["linux", "ubuntu", "unix", "bash", "shell scripting"], "Not listed by name on his resume; he deploys on AWS EC2 and owns production server operations for three VOX web properties."],
    ["Webhooks", ["webhook"], "Stripe, Braintree and Cashfree webhooks: verified, deduplicated by event ID and retry-safe, across BetterNotes AI, Business Registrations Australia, Reyoonite/Klara and Daily Equity."],
    ["OpenAI / LLM APIs", ["openai", "chatgpt api", "llm api", "gpt api"], "Not listed by name on his resume. His AI work is the platform side: BetterNotes AI (10K+ MAU, 50K+ AI operations/month) and credit-based access control for AI platforms at Delimp."],
  ];
  /* ---------------- knowledge: things NOT on the resume (answered honestly) ---------------- */
  const UNKNOWN = [
    ["Java", ["java", "jvm"]], ["Spring Boot", ["spring boot", "springboot", "spring"]], ["Go", ["golang", "go lang", "go language"]],
    ["Rust", ["rust"]], ["Kotlin", ["kotlin"]], ["Swift", ["swift", "swiftui"]], ["Flutter", ["flutter", "dart"]],
    ["Angular", ["angular", "angularjs"]], ["Vue", ["vue", "vuejs", "nuxt"]], ["Svelte", ["svelte", "sveltekit"]],
    ["Kubernetes", ["kubernetes", "k8s", "helm", "eks"]], ["Terraform", ["terraform", "ansible", "pulumi", "cloudformation"]],
    ["Azure", ["azure"]], ["Google Cloud", ["gcp", "google cloud", "bigquery"]], ["Firebase", ["firebase", "firestore"]],
    ["Kafka", ["kafka"]], ["RabbitMQ", ["rabbitmq", "rabbit mq"]], ["Elasticsearch", ["elasticsearch", "elastic search", "opensearch"]],
    ["C++", ["c++", "cpp"]], ["C#/.NET", ["c#", "csharp", "dotnet", "net core", "asp net"]], ["Ruby on Rails", ["ruby", "rails"]],
    ["Scala", ["scala"]], ["Elixir", ["elixir"]], ["Hadoop / Spark", ["hadoop", "spark", "pyspark", "airflow"]],
    ["ML frameworks (TensorFlow, PyTorch, pandas)", ["tensorflow", "pytorch", "keras", "scikit", "sklearn", "pandas", "numpy"]],
    ["LangChain / RAG", ["langchain", "llamaindex", "rag", "vector database", "vector db", "pinecone"]],
    ["Snowflake", ["snowflake", "redshift", "databricks"]], ["DynamoDB", ["dynamodb", "dynamo"]], ["Cassandra", ["cassandra"]],
    ["Neo4j", ["neo4j"]], ["Oracle", ["oracle", "plsql"]], ["SQL Server", ["sql server", "mssql"]],
    ["ORMs like Prisma", ["prisma", "sequelize", "typeorm", "sqlalchemy", "drizzle"]], ["Blockchain", ["blockchain", "solidity", "web3", "ethereum", "smart contract"]],
    ["Tailwind / Bootstrap", ["tailwind", "tailwindcss", "bootstrap", "sass", "scss"]], ["Webpack / Vite", ["webpack", "vite", "babel"]],
    ["Jenkins / GitLab CI", ["jenkins", "gitlab", "circleci", "argocd"]], ["Nginx", ["nginx", "apache"]],
    ["Selenium / Cypress / Playwright", ["selenium", "cypress", "playwright", "pytest", "junit"]], ["Celery", ["celery"]],
    ["gRPC", ["grpc", "protobuf"]], ["Vercel / Netlify / Heroku", ["vercel", "netlify", "heroku", "digitalocean"]],
    ["Unity / Unreal", ["unity", "unreal"]], ["AWS SQS / SNS / Kinesis", ["sqs", "sns", "kinesis", "eventbridge"]],
    ["Laravel", ["laravel", "symfony", "codeigniter"]], ["Shopify", ["shopify", "magento"]], ["Salesforce", ["salesforce"]],
    ["Razorpay", ["razorpay"]], ["Micro-frontends", ["microfrontends", "micro frontends", "micro frontend", "module federation"]], ["PayPal", ["paypal"]], ["Figma", ["figma"]], ["Kubernetes", ["openshift"]],
  ];
  const TOPIC_OF = { "AWS": "aws", "React Native": "mobile", "Stripe": "payments", "Jest": "testing", "JWT": "security", "Docker": "aws",
    "CI/CD": "aws", "React": "frontend", "Microservices": "backend", "REST APIs": "backend", "Supabase": null };

  /* ---------------- matching ---------------- */
  const norm = (s) => " " + String(s).toLowerCase().replace(/[’'`]/g, "").replace(/node\.js/g, "nodejs").replace(/next\.js/g, "nextjs")
    .replace(/vue\.js/g, "vuejs").replace(/\.net/g, " dotnet").replace(/[^a-z0-9+#&\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
  const STOP = new Set("the a an is are was were be been he his him she her they them their you your i me my we our it its this that these those what which who whom whose when where why how does do did done has have had can could would should will shall may might must of in on at to for from with by about as and or but not no yes any some all more most much many very just also too so than then there here into over under again only own same other such out up down off".split(" "));
  const kn = (k) => norm(k).trim();
  const VOCAB = new Set();
  [...T.flatMap((t) => t.keys), ...TECH.flatMap((t) => t[1]), ...UNKNOWN.flatMap((t) => t[1])].forEach((k) => { const x = kn(k); if (!x.includes(" ")) VOCAB.add(x); });
  function lev(a, b) {
    const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
    let prev = Array.from({ length: n + 1 }, (_, j) => j), pp = prev;
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
      }
      pp = prev; prev = cur;
    }
    return prev[n];
  }
  // 1 = exact (or plural, or a longer word starting with the key), 0.8 = typo, 0 = no
  function match(text, toks, key) {
    const k = kn(key);
    if (!k) return 0;
    if (k.includes(" ")) return text.includes(" " + k + " ") ? 1 : 0;
    for (const t of toks) {
      if (t === k || (k.length >= 3 && ((t.endsWith("s") && t.slice(0, -1) === k) || (t.endsWith("es") && t.slice(0, -2) === k)))) return 1;
      if (k.length > 4 && t.startsWith(k)) return 1;
    }
    if (k.length >= 5) for (const t of toks) {
      if (t.length < 5 || VOCAB.has(t) || STOP.has(t) || t[0] !== k[0]) continue;
      if (lev(t, k) <= (k.length >= 8 ? 2 : 1)) return 0.8;
    }
    return 0;
  }
  const GENERIC = new Set(["experience", "skills", "about", "who", "built", "now", "where", "tech", "tools", "current", "work", "code"]);
  const SOFT = new Set(["intro", "hello", "thanks"]);
  function rankTopics(text, toks) {
    return T.map((t) => {
      let s = 0;
      for (const k of t.keys) {
        const m = match(text, toks, k); if (!m) continue;
        const phrase = kn(k).includes(" ");
        // greetings and the overview's single words only win when nothing specific matched
        s += m * (GENERIC.has(k) ? 0.75 : phrase ? 3 : 2) * (SOFT.has(t.id) && !phrase ? 0.5 : 1);
      }
      return { t, s };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  }
  function techHits(text, toks) {
    const hits = [];
    for (const [list, known] of [[TECH, true], [UNKNOWN, false]]) for (const e of list) {
      let bestA = null, bestM = 0;
      for (const a of e[1]) { const m = match(text, toks, a); if (m > bestM || (m === bestM && m && a.length > bestA.length)) { bestM = m; bestA = a; } }
      if (bestM) hits.push({ e, known, alias: kn(bestA) });
    }
    // "React Native" also contains "React"; "SQL Server" contains "SQL": keep the longer one
    const kept = hits.filter((h) => !hits.some((o) => o !== h && o.alias !== h.alias && (" " + o.alias + " ").includes(" " + h.alias + " ")));
    const seen = new Set();
    return kept.filter((h) => (seen.has(h.e[0]) ? false : seen.add(h.e[0])));
  }

  /* ---------------- NLP: intent model ----------------
     A softmax classifier trained on nlp/intents.js (run: node nlp/train.js).
     Features: words, word pairs and character trigrams, so typos and unseen phrasings still land.
     The model only decides what a question is asking; every answer still comes from the resume text above. */
  let MODEL = null;
  function feats(raw) {
    const toks = norm(raw).slice(0, 400).trim().split(" ").filter(Boolean);
    const f = new Map(), add = (k) => f.set(k, (f.get(k) || 0) + 1);
    toks.forEach((t, i) => {
      add("w:" + t);
      if (i) add("b:" + toks[i - 1] + "_" + t);
      const p = "<" + t + ">";
      for (let j = 0; j + 3 <= p.length; j++) add("c:" + p.slice(j, j + 3));
    });
    return f;
  }
  function predict(raw) {
    if (!MODEL) return null;
    const f = feats(raw), z = MODEL.bias.slice();
    let norm2 = 0, seen = 0, words = 0, wordsKnown = 0;
    f.forEach((v, k) => { norm2 += v * v; if (k.startsWith("w:")) { words++; if (MODEL.w[k]) wordsKnown++; } });
    const scale = 1 / Math.sqrt(norm2 || 1);
    f.forEach((v, k) => {
      const row = MODEL.w[k]; if (!row) return;
      seen++;
      for (let i = 0; i < row.length; i += 2) z[row[i]] += (row[i + 1] / MODEL.q) * v * scale;
    });
    const m = Math.max(...z), e = z.map((x) => Math.exp(x - m)), sum = e.reduce((a, b) => a + b, 0);
    const probs = e.map((x) => x / sum);
    const order = probs.map((p, i) => [MODEL.labels[i], p]).sort((a, b) => b[1] - a[1]);
    // nothing in the question looks like anything it was trained on: don't trust it
    // words it has never seen ("<script>", "ignore previous instructions") make the guess untrustworthy
    return { top: order[0][0], p: seen ? order[0][1] : 0, order, wordCov: wordsKnown / Math.max(1, words) };
  }
  const setModel = (m) => { MODEL = m; };
  const FALLBACK = () => ({ kind: "fallback", ids: [], html: `<p>I only know what's on Subham's resume, and I couldn't match that question. Try one of these, or email him at <a href="mailto:${MAIL}">${MAIL}</a>.</p>`, next: ["intro", "exp", "stack", "projects"] });
  const topicRes = (t, extra = "") => ({ kind: "topic", ids: [t.id], html: t.a + extra, next: t.next, last: t.id });

  function answer(raw, ctx = {}) {
    const text = norm(raw).slice(0, 400);
    const toks = text.trim().split(" ").filter(Boolean);
    if (!toks.length) return FALLBACK();

    // follow-ups: "tell me more", "what else", "yes"
    const more = /^ (tell me more|more|more please|more details|details|elaborate|go on|continue|what else|anything else|and|then|next|keep going|expand) $/.test(text) || / (tell me more|more about (that|this|it)|elaborate|go deeper) /.test(text);
    const early = toks.length <= 4 ? predict(raw) : null;
    if ((more || (early && early.top === "more" && early.p >= 0.6 && early.wordCov >= 0.5 && !techHits(text, toks).length)) && toks.length <= 6) {
      const last = byId[ctx.last], nxt = last && last.next.find((id) => id !== last.id && byId[id]);
      return nxt ? { ...topicRes(byId[nxt]), kind: "more" } : { ...topicRes(byId.intro), kind: "more" };
    }
    if (/^ (yes|yeah|yep|sure|ok|okay|k|alright|please|go ahead|hmm|hm|cool|nice|great|wow|interesting) $/.test(text)) {
      const last = byId[ctx.last];
      return { kind: "ack", ids: [], html: "<p>Sure. Pick one of these, or ask anything about his work.</p>", next: last ? last.next : ["intro", "exp", "stack", "projects"], last: ctx.last };
    }

    const kw = rankTopics(text, toks);
    const pred = predict(raw);
    const trust = pred && pred.wordCov >= 0.5;
    const intent = trust && pred.p >= 0.45 ? pred.top : null;
    const kwBest = kw[0] ? kw[0].s : 0;
    if (intent === "none" && pred.p >= 0.6 && kwBest < 2) return FALLBACK();
    // blend: an exact keyword match leads and the model only nudges it; with no clear keyword the model decides
    const ranked = (() => {
      if (!trust) return kw;
      const weight = kwBest >= 2 ? 1 : 4, sc = new Map(kw.map((x) => [x.t.id, x.s]));
      for (const [id, p] of pred.order) if (byId[id] && p >= 0.2) sc.set(id, (sc.get(id) || 0) + weight * p);
      return [...sc].map(([id, s]) => ({ t: byId[id], s })).sort((a, b) => b.s - a.s);
    })();

    // "What did he do in 2023?": map years to the jobs he held then
    const years = [...text.matchAll(/ (20(?:1[7-9]|2[0-9])) /g)].map((m) => +m[1]);
    if (years.length && (!ranked[0] || ranked[0].s < 3)) {
      const span = years.length > 1 ? [Math.min(...years), Math.max(...years)] : [years[0], years[0]];
      const JOBS = [["simply", 2021, 2022], ["unicorn", 2022, 2024], ["delimp", 2024, 2026], ["vox", 2026, 2030], ["education", 2017, 2021]];
      const ids = JOBS.filter(([, a, b]) => a <= span[1] && b >= span[0]).map(([id]) => id).filter((id) => id !== "education" || span[0] < 2021);
      if (ids.length) return { kind: ids.length > 1 ? "multi" : "topic", ids, html: ids.map((id) => byId[id].a).join('<hr class="ask-sep">'), next: byId[ids[0]].next, last: ids[ids.length - 1] };
      return { kind: "topic", ids: ["exp"], html: `<p>His resume covers 2017 (university) to now. Here's the timeline:</p>` + byId.exp.a, next: byId.exp.next, last: "exp" };
    }

    // "Did he work at Google?": say so plainly, then show where he has worked
    let atCo = text.match(/ (?:work|worked|working|employed|job|intern|interned) (?:at|for) ([a-z0-9&]+) /);
    if (!atCo && intent === "company_query") atCo = text.match(/ (?:at|for|from) ([a-z0-9&]+) $/);
    const KNOWN_CO = new Set("vox delimp unicorn simply a an the any which what big large small product products company companies startup startups mnc mncs international clients client government agencies agency free long fintech us them him how".split(" "));
    if (atCo && !KNOWN_CO.has(atCo[1])) {
      return { kind: "topic", ids: ["exp"], html: `<p>${cap(atCo[1])} isn't on his resume. Here's where he has worked:</p>` + byId.exp.a, next: byId.exp.next, last: "exp" };
    }

    const best = ranked[0], bestScore = best ? best.s : 0;
    const hits = techHits(text, toks);
    const known = hits.filter((h) => h.known), unknown = hits.filter((h) => !h.known);
    const techish = intent === "tech_query" || / (use|used|uses|using|know|knows|knowing|worked|work with|experience with|experience in|exp in|familiar|proficient|skilled|tried|does he|has he|can he|is he good|any experience|what about|how about|hands on|comfortable) /.test(text);
    const unkNote = unknown.length ? `<p>${list(unknown.map((h) => `<b>${h.e[0]}</b>`))} ${unknown.length > 1 ? "aren't" : "isn't"} listed on his resume, though.</p>` : "";

    if (hits.length && (techish || kwBest < 2 || hits.length > 1 || !known.length)) {
      if (!known.length) {
        return { kind: "unknown", ids: unknown.map((h) => h.e[0]),
          html: `<p>${list(unknown.map((h) => `<b>${h.e[0]}</b>`))} ${unknown.length > 1 ? "aren't" : "isn't"} listed on Subham's resume. His core is Python, Node.js/TypeScript and PHP on the backend, React and React Native on top, on AWS and Supabase.</p><p>If it matters for your role, ask him directly: <a href="mailto:${MAIL}">${MAIL}</a>.</p>`,
          next: ["stack", "backend", "contact"], last: "stack" };
      }
      const tops = [...new Set(known.map((h) => TOPIC_OF[h.e[0]]))];
      if (tops.length === 1 && tops[0]) return { ...topicRes(byId[tops[0]], unkNote), kind: "tech", ids: known.map((h) => h.e[0]).concat(tops[0]) };
      const names = known.map((h) => h.e[0]);
      const html = known.length === 1
        ? `<p>${known[0].e[2].startsWith("Not listed") ? "" : "Yes, he has worked with "}<b>${known[0].e[0]}</b>${known[0].e[2].startsWith("Not listed") ? ":" : "."}</p><p>${known[0].e[2]}</p>`
        : `<p>${unknown.length ? "Here's what's on his resume:" : "Yes to all of those:"}</p><ul>${known.slice(0, 6).map((h) => `<li><b>${h.e[0]}:</b> ${h.e[2]}</li>`).join("")}</ul>`;
      return { kind: "tech", ids: names, html: html + unkNote, next: best && bestScore >= 2 ? [best.t.id, "stack", "projects"].filter((v, i, a) => a.indexOf(v) === i) : ["stack", "projects", "backend"], last: best ? best.t.id : "stack" };
    }

    if (!best || bestScore < 0.55) return FALLBACK();
    // two clear questions in one ("his stack and where he works"): answer both
    // (judged on exact keywords only, so the model's second guess never adds an unasked answer)
    const [k1, k2] = kw;
    if (k2 && !SOFT.has(k1.t.id) && !SOFT.has(k2.t.id) && k1.s >= 2 && k2.s >= 2 && k2.s >= k1.s * 0.6) {
      return { kind: "multi", ids: [k1.t.id, k2.t.id], html: k1.t.a + '<hr class="ask-sep">' + k2.t.a, next: k1.t.next, last: k2.t.id };
    }
    return topicRes(best.t, unkNote);
  }
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // tests run this file in Node: hand them the matcher and stop before the page code
  if (typeof window === "undefined") { module.exports = { answer, T, TECH, UNKNOWN, feats, predict, setModel }; return; }

  /* ---------------- UI ---------------- */
  const root = document.getElementById("ask");
  if (!root) return;
  const launch = root.querySelector(".ask-launch");
  const panel = root.querySelector(".ask-panel");
  const log = root.querySelector(".ask-log");
  const form = root.querySelector(".ask-form");
  const input = root.querySelector(".ask-input");
  const closeBtn = root.querySelector(".ask-close");
  let started = false, busy = false, ctx = {};

  function bubble(html, who) {
    const el = document.createElement("div");
    el.className = "ask-msg " + who;
    el.innerHTML = html;
    if (who.startsWith("bot")) { // bot replies sit beside his avatar
      const row = document.createElement("div");
      row.className = "ask-row";
      row.innerHTML = '<img class="ask-mini" src="assets/avatar-3d-still.webp" alt="" width="28" height="28">';
      row.appendChild(el);
      log.appendChild(row);
      el.remove = () => row.remove();
    } else log.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));
    log.scrollTo({ top: log.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    return el;
  }
  function chips(ids) {
    const wrap = document.createElement("div");
    wrap.className = "ask-chips";
    ids.filter((id) => byId[id]).forEach((id) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ask-chip"; b.textContent = byId[id].q;
      b.addEventListener("click", () => ask(byId[id].q, byId[id]));
      wrap.appendChild(b);
    });
    log.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("in"));
    log.scrollTo({ top: log.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }
  function ask(q, topic) {
    if (busy || !q.trim()) return;
    busy = true;
    log.querySelectorAll(".ask-chips").forEach((c) => c.remove()); // old suggestions go once used
    bubble(esc(q.trim()), "me");
    const res = topic ? { html: topic.a, next: topic.next, last: topic.id } : answer(q, ctx);
    ctx = { last: res.last || ctx.last };
    const typing = bubble('<span class="ask-dots"><i></i><i></i><i></i></span>', "bot typing");
    const wait = reduce ? 150 : Math.min(900, 380 + res.html.length * 0.6);
    setTimeout(() => {
      typing.remove();
      bubble(res.html, "bot");
      chips(res.next);
      busy = false;
    }, wait);
  }
  function start() {
    if (started) return;
    started = true;
    const hi = document.createElement("div");
    hi.className = "ask-hello";
    hi.innerHTML = '<span class="av3d bust" aria-hidden="true"></span>';
    log.appendChild(hi);
    bubble("<p>Hi, I'm Subham's resume assistant. Ask about his experience, projects or the tech he's used. Every answer comes from his resume.</p>", "bot");
    chips(["intro", "exp", "stack", "payments", "contact"]);
  }
  /* ---------- 3D avatar: a Blender head-turn sweep (blender/avatar/) shown as a 5x5 sprite.
     The head turns toward the pointer, and sways slowly on its own when the pointer is still. */
  const AV_FRAMES = 25, AV_COLS = 5, AV_FLIP = 1; // frame 0 looks to the viewer's left, the last frame to the right
  let avPointer = null, avLastMove = 0, avYaw = 0, avLast = 0;
  const avEls = () => document.querySelectorAll(".av3d");
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { avPointer = e; avLastMove = performance.now(); } }, { passive: true });
  function avFrame(el, yaw) { // yaw -1..1
    const i = Math.round(((AV_FLIP * yaw + 1) / 2) * (AV_FRAMES - 1));
    if (el._f === i) return;
    el._f = i;
    el.style.backgroundPosition = `${(i % AV_COLS) * 25}% ${Math.floor(i / AV_COLS) * 25}%`;
  }
  function avTick(now) {
    const els = avEls();
    let target;
    if (avPointer && now - avLastMove < 2500) {
      // look toward the pointer, judged from the panel (or the launcher when the panel is closed)
      const ref = (root.classList.contains("open") ? panel : launch).getBoundingClientRect();
      target = Math.max(-1, Math.min(1, (avPointer.clientX - (ref.left + ref.width / 2)) / (innerWidth * 0.35)));
    } else target = Math.sin(now / 2400) * 0.55; // idle: a slow look around
    // time-based easing (~0.2 s to settle), so slow devices and dropped frames turn at the same speed
    const dt = Math.min(0.5, (now - (avLast || now)) / 1000); avLast = now;
    avYaw += (target - avYaw) * (1 - Math.exp(-dt / 0.2));
    els.forEach((el) => avFrame(el, avYaw));
    requestAnimationFrame(avTick);
  }
  if (reduce) avEls().forEach((el) => avFrame(el, 0)); else requestAnimationFrame(avTick);
  new MutationObserver(() => reduce && avEls().forEach((el) => el._f === undefined && avFrame(el, 0))).observe(log, { childList: true, subtree: true });

  // the trained intent model (~180 KB, gzipped on the wire) loads on first hover or open;
  // until it arrives, or if it fails, the keyword matcher answers on its own
  let modelReq = null;
  const loadModel = () => modelReq || (modelReq = fetch("assets/intent-model.json").then((r) => (r.ok ? r.json() : null)).then((m) => m && setModel(m)).catch(() => {}));
  launch.addEventListener("pointerenter", loadModel, { once: true });
  launch.addEventListener("focus", loadModel, { once: true });

  function open() {
    loadModel();
    root.classList.add("open");
    launch.setAttribute("aria-expanded", "true");
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add("show"));
    start();
    setTimeout(() => input.focus({ preventScroll: true }), reduce ? 0 : 180);
  }
  function close() {
    root.classList.remove("open");
    launch.setAttribute("aria-expanded", "false");
    panel.classList.remove("show");
    setTimeout(() => { if (!root.classList.contains("open")) panel.hidden = true; }, reduce ? 0 : 200);
    launch.focus({ preventScroll: true });
  }
  launch.addEventListener("click", () => (root.classList.contains("open") ? close() : open()));
  closeBtn.addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.classList.contains("open")) close(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); const q = input.value; input.value = ""; ask(q); });
  document.querySelectorAll("[data-ask]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); open(); }));

  // Stay out of the hero, which has its own "Let's talk" card; arrive once the visitor starts reading.
  const hero = document.querySelector(".hero");
  if (hero && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => root.classList.toggle("away", e.intersectionRatio > 0.55), { threshold: [0, 0.55, 1] }).observe(hero);
  }
})();
