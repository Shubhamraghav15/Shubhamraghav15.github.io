// "Ask about Subham": a resume assistant that runs entirely in the browser.
// No server, no API key, nothing sent anywhere. Every answer below comes from the resume;
// anything not covered gets an honest "not on the resume" and a way to ask him directly.
(() => {
  const MAIL = "subhamraghav9@gmail.com";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- knowledge: topics ---------------- */
  const T = [
    { id: "intro", q: "Give me the short version", keys: ["who", "who is", "about", "summary", "introduce", "short version", "overview", "profile", "background", "yourself", "himself", "subham"],
      a: `<p>Subham is a backend-focused <b>Senior Full Stack Engineer</b> in Bengaluru with <b>5.5 years</b> of experience.</p>
<p>He builds backend services, APIs and data models with Python (Django, FastAPI), Node.js and AWS, and ships the React and React Native apps on top. His focus is consistency, fault tolerance and performance: payments that reconcile, ledgers, access control.</p>
<p>He led a 6-engineer team that shipped 8 production platforms, and built systems serving 10K+ monthly active users.</p>`,
      next: ["exp", "stack", "projects"] },

    { id: "years", q: "How many years of experience?", keys: ["years", "how long", "experience level", "seniority", "senior", "how experienced", "total experience", "yoe"],
      a: `<p><b>5.5 years</b>, all in full stack roles with a backend lean, starting September 2021.</p>
<ul><li>VOX India: Senior Software Developer (Jul 2026–now)</li><li>Delimp Technologies: Senior Full Stack Engineer & Team Lead (Oct 2024–Jun 2026)</li><li>Unicorn Tech Media: Full Stack Developer (Nov 2022–Jul 2024)</li><li>Simply Logistics: Full Stack Developer (Sep 2021–Oct 2022)</li></ul>`,
      next: ["lead", "vox", "delimp"] },

    { id: "exp", q: "Walk me through his experience", keys: ["experience", "work history", "career", "jobs", "companies", "worked at", "previous roles", "employment", "roles", "timeline", "where has he worked", "work experience"],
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

    { id: "lead", q: "Has he led a team?", keys: ["lead", "leader", "leadership", "manage", "managed", "management", "mentor", "mentored", "team size", "people", "sprint"],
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

    { id: "chatapp", q: "Is any of his code public?", keys: ["github", "open source", "public code", "chat app", "chat application", "code sample", "his code", "see his code", "code", "repo", "repository", "django channels"],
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

    { id: "backend", q: "How strong is he on backend?", keys: ["backend", "back end", "server side", "api", "apis", "api design", "rest", "microservice", "microservices", "service layer", "architecture", "system design", "distributed"],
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

    { id: "reliability", q: "Reliability and performance wins?", keys: ["reliability", "performance", "optimize", "optimise", "optimization", "fault", "fault tolerant", "scale", "scalable", "scalability", "latency", "speed", "faster", "idempotency", "retries", "incident", "uptime", "monitoring"],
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

    { id: "hire", q: "Why should we hire him?", keys: ["why hire", "hire", "strength", "strengths", "fit", "stand out", "unique", "good at", "best at", "value", "why him", "pitch"],
      a: `<ul><li><b>Backend depth where it matters:</b> payments, ledgers, access control and integrations that have to be correct, with results like 90% fewer payment inconsistencies and a ~99% success rate on government APIs.</li>
<li><b>Ships the whole product:</b> APIs and data models through to React and React Native apps.</li>
<li><b>Proven lead:</b> 6 engineers, 8 production platforms, plus a nationwide pilot run to completion.</li>
<li><b>Owns it in production:</b> monitoring, incidents, performance (failures down 30%+, APIs up to 25% faster).</li></ul>`,
      next: ["contact", "projects", "lead"] },

    { id: "location", q: "Where is he based? Remote?", keys: ["location", "based", "where", "city", "bengaluru", "bangalore", "remote", "relocate", "relocation", "onsite", "hybrid", "office", "wfh"],
      a: `<p>He's based in <b>Bengaluru</b> and open to senior backend and full stack roles in Bengaluru or remote.</p>`,
      next: ["availability", "contact", "intro"] },

    { id: "availability", q: "Is he open to new roles?", keys: ["available", "availability", "open to", "looking", "job search", "notice", "notice period", "join", "joining", "start date", "when can", "opportunities", "hiring"],
      a: `<p>Yes, he's open to <b>senior backend and full stack roles</b>.</p>
<p>For notice period, start date and other specifics, email him: <a href="mailto:${MAIL}">${MAIL}</a>. Email gets the fastest reply.</p>`,
      next: ["contact", "hire", "location"] },

    { id: "salary", q: "What are his salary expectations?", keys: ["salary", "ctc", "compensation", "pay", "package", "expected", "expectation", "lpa", "rate", "hourly"],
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

    { id: "hello", q: "Hi", keys: ["hi", "hello", "hey", "yo", "hola", "namaste", "good morning", "good evening"],
      a: `<p>Hi! Ask me anything about Subham's experience, projects or tech stack.</p>`,
      next: ["intro", "exp", "stack"] },

    { id: "thanks", q: "Thanks", keys: ["thanks", "thank you", "thx", "great", "cool", "awesome", "nice", "perfect"],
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
    ["PHP", ["php", "laravel"], "BetterNotes AI and Business Registrations Australia backends. (Laravel specifically isn't on his resume.)"],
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
    ["MySQL", ["mysql", "sql server"], "MySQL is in his data stack. (SQL Server isn't on his resume.)"],
    ["Redis", ["redis", "cache", "caching"], "Redis powers his real-time chat app; caching work at Unicorn Tech Media."],
    ["Supabase", ["supabase", "edge function", "edge functions", "rls", "row level security"], "BetterNotes AI (triggers + edge functions for credits), Delimp's event-driven backends, and Daily Equity (RLS, 9 edge functions)."],
    ["AWS", ["aws", "amazon web services"], "EC2, S3, Lambda, AppSync, Amplify, Serverless: the VOX app backend, Unicorn's AppSync APIs, and Business Registrations Australia on Amplify + S3."],
    ["Docker", ["docker", "container", "containers"], "Docker-based CI/CD with DevOps at Delimp."],
    ["CI/CD", ["github actions", "cicd", "ci cd", "pipeline", "pipelines"], "GitHub Actions CI on his chat app; Docker-based CI/CD at Delimp."],
    ["Stripe", ["stripe"], "BetterNotes AI, Business Registrations Australia, Reyoonite/Klara and Delimp, all with webhook-driven, ledger-based tracking."],
    ["Braintree", ["braintree", "paypal"], "Business Registrations Australia, alongside Stripe."],
    ["Cashfree", ["cashfree", "razorpay", "upi"], "Daily Equity: signature-verified Cashfree webhooks and refunds. (Razorpay isn't on his resume.)"],
    ["HubSpot", ["hubspot", "crm"], "HubSpot CRM integration at Delimp, and workflow automation on Reyoonite/Klara (~70% less overhead)."],
    ["WooCommerce", ["woocommerce", "wordpress", "ecommerce", "e commerce"], "Python cron sync between WooCommerce and a third-party warehouse system at Delimp (2 apps, 50+ SKUs)."],
    ["Payload CMS", ["payload", "cms"], "The paragliding booking-platform recovery."],
    ["JWT", ["jwt", "json web token", "token"], "JWT auth across Delimp services, at Simply Logistics, and for WebSockets in his chat app."],
    ["Auth0", ["auth0"], "Listed in his security toolkit."],
    ["Jest", ["jest", "mocha", "chai", "postman"], "Jest, Mocha, Chai and Postman for API and unit testing; 40 unit tests in Daily Equity."],
    ["Microservices", ["microservices", "microservice", "event driven", "event-driven", "queue", "queues", "async", "asynchronous"], "REST microservices and event-driven backends at Delimp; microservice decisions at Unicorn."],
  ];
  const TOPIC_OF = { "AWS": "aws", "React Native": "mobile", "Stripe": "payments", "Jest": "testing", "JWT": "security", "Docker": "aws", "CI/CD": "aws", "React": "frontend", "Microservices": "backend" };
  const UNKNOWN_HINT = /\b(java|spring|golang|go lang|rust|kotlin|swift|flutter|dart|angular|vue|svelte|kubernetes|k8s|terraform|azure|gcp|google cloud|kafka|rabbitmq|elasticsearch|c\+\+|c#|\.net|dotnet|ruby|rails|scala|hadoop|spark|tensorflow|pytorch|snowflake|dynamodb|cassandra|graphql federation|solidity|blockchain)\b/;

  /* ---------------- matching ---------------- */
  const norm = (s) => " " + s.toLowerCase().replace(/[’']/g, "").replace(/node\.js/g, "nodejs").replace(/next\.js/g, "nextjs").replace(/[^a-z0-9+#&\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
  const has = (text, k) => text.includes(" " + k + " ") || (k.length > 4 && text.includes(" " + k));

  const GENERIC = new Set(["experience", "skills", "about", "who", "built", "now", "where", "tech", "tools", "current"]);
  function scoreTopics(text) {
    let best = null, bestScore = 0;
    for (const t of T) {
      let s = 0;
      for (const k of t.keys) if (has(text, norm(k).trim())) s += GENERIC.has(k) ? 0.75 : k.includes(" ") ? 3 : 2;
      if (t.id === "intro") s *= 0.5; // only wins when nothing specific matched
      if (s > bestScore) { bestScore = s; best = t; }
    }
    return { best, bestScore };
  }

  function answer(raw) {
    const text = norm(raw);
    // which alias matched each technology; drop "React" when "React Native" also matched
    let techHits = TECH.map((t) => [t, t[1].filter((a) => has(text, a)).sort((x, y) => y.length - x.length)[0]]).filter(([, m]) => m);
    techHits = techHits.filter(([, m]) => !techHits.some(([, o]) => o !== m && o.includes(m))).map(([t]) => t);
    const { best, bestScore } = scoreTopics(text);
    const techish = /\b(use|used|using|know|knows|worked|work with|experience with|experience in|familiar|proficient|skilled|tried|does he|has he|can he)\b/.test(text);

    // "Has he used Java?": an honest no beats a guess
    const unk = text.match(UNKNOWN_HINT);
    if (unk && !techHits.length) {
      return { html: `<p><b>${cap(unk[1])}</b> isn't on Subham's resume. His core is Python, Node.js/TypeScript and PHP on the backend, with React and React Native on top.</p><p>If it matters for your role, ask him directly: <a href="mailto:${MAIL}">${MAIL}</a>.</p>`, next: ["stack", "backend", "contact"] };
    }
    // Specific technologies: where he used each one
    if (techHits.length && (techish || bestScore < 4 || techHits.length > 1)) {
      const r = techAnswer(techHits, best, bestScore);
      if (unk) r.html += `<p><b>${cap(unk[1])}</b> isn't on his resume, though.</p>`;
      return r;
    }
    if (best && bestScore >= 0.7) return { html: best.a, next: best.next };
    return {
      html: `<p>I only know what's on Subham's resume, and I couldn't match that question. Try one of these, or email him at <a href="mailto:${MAIL}">${MAIL}</a>.</p>`,
      next: ["intro", "exp", "stack", "projects"],
    };
  }
  function techAnswer(techHits, best, bestScore) {
    {
      const items = techHits.slice(0, 4).map(([name, , where]) => `<li><b>${name}:</b> ${where}</li>`).join("");
      if (techHits.length === 1 && TOPIC_OF[techHits[0][0]]) { const t = byId[TOPIC_OF[techHits[0][0]]]; return { html: t.a, next: t.next }; }
      if (techHits.length === 1) return { html: `<p>Yes, he has worked with <b>${techHits[0][0]}</b>.</p><p>${techHits[0][2]}</p>`, next: ["stack", "projects", "backend"] };
      return { html: `<p>Yes to all of those:</p><ul>${items}</ul>`, next: best && bestScore >= 2 ? [best.id, "stack", "projects"] : ["stack", "projects", "backend"] };
    }
  }
  const cap = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------------- UI ---------------- */
  const root = document.getElementById("ask");
  if (!root) return;
  const launch = root.querySelector(".ask-launch");
  const panel = root.querySelector(".ask-panel");
  const log = root.querySelector(".ask-log");
  const form = root.querySelector(".ask-form");
  const input = root.querySelector(".ask-input");
  const closeBtn = root.querySelector(".ask-close");
  let started = false, busy = false;

  function bubble(html, who) {
    const el = document.createElement("div");
    el.className = "ask-msg " + who;
    el.innerHTML = html;
    log.appendChild(el);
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
    const res = topic ? { html: topic.a, next: topic.next } : answer(q);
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
    bubble("<p>Hi, I'm Subham's resume assistant. Ask about his experience, projects or the tech he's used. Every answer comes from his resume.</p>", "bot");
    chips(["intro", "exp", "stack", "payments", "contact"]);
  }
  function open() {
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
