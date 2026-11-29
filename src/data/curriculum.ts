import type { Course, MilestoneBadge, TechTrack, TrackId } from "@/types/mytube";

export const TECH_TRACKS: TechTrack[] = [
  {
    id: "web-dev",
    code: "Web",
    title: "Web Dev (Frontend & React)",
    shortTitle: "Web Dev",
    tagline:
      "Master React, TypeScript, and modern Next.js App Router applications from scratch.",
    accentHex: "#00E5FF",
    topics: ["React & Hooks", "TypeScript", "Next.js App Router"],
    badgeId: "junior-architect",
  },
  {
    id: "backend-systems",
    code: "Backend",
    title: "Backend & Distributed Systems",
    shortTitle: "Backend",
    tagline:
      "Build production Node.js/Express APIs, load balancers, and scalable distributed systems.",
    accentHex: "#38BDF8",
    topics: ["Node.js & Express", "REST APIs", "System Design"],
    badgeId: "junior-architect",
  },
  {
    id: "ai-llms",
    code: "AI & LLMs",
    title: "AI Systems & LLMs",
    shortTitle: "AI & LLMs",
    tagline:
      "Build neural networks and GPT transformers from scratch, plus production agentic AI workflows.",
    accentHex: "#6366F1",
    topics: ["Neural Nets", "GPT From Scratch", "Agentic AI"],
    badgeId: "autonomous-agent-builder",
  },
  {
    id: "dsa-cs",
    code: "DSA & CS",
    title: "Data Structures & CS Fundamentals",
    shortTitle: "DSA & CS",
    tagline:
      "Harvard CS50 foundations, core data structures, and graph algorithms for technical mastery.",
    accentHex: "#818CF8",
    topics: ["CS50 Core", "Data Structures", "Graph Algorithms"],
    badgeId: "junior-architect",
  },
  {
    id: "mobile-eng",
    code: "Mobile",
    title: "Mobile Engineering",
    shortTitle: "Mobile",
    tagline:
      "Ship cross-platform React Native, Flutter, and native Android mobile apps cleanly.",
    accentHex: "#2DD4BF",
    topics: ["React Native", "Native Android", "Flutter"],
    badgeId: "junior-architect",
  },
  {
    id: "cloud-devops",
    code: "Cloud",
    title: "Cloud & DevOps",
    shortTitle: "Cloud & DevOps",
    tagline:
      "Containerize services with Docker, orchestrate Kubernetes, automate CI/CD, and deploy on AWS.",
    accentHex: "#A78BFA",
    topics: ["Docker", "Kubernetes", "CI/CD & AWS"],
    badgeId: "junior-architect",
  },
  {
    id: "database-systems",
    code: "Databases",
    title: "Database Systems",
    shortTitle: "Databases",
    tagline:
      "Design relational SQL schemas in PostgreSQL/MySQL and document stores with MongoDB.",
    accentHex: "#34D399",
    topics: ["SQL & Indexing", "PostgreSQL", "MongoDB NoSQL"],
    badgeId: "junior-architect",
  },
  {
    id: "robotics-ai",
    code: "Robotics",
    title: "Robotics & Physical AI",
    shortTitle: "Robotics AI",
    tagline:
      "Build real robots with ROS 2, URDF simulation, control loops, and OpenCV computer vision.",
    accentHex: "#22D3EE",
    topics: ["ROS 2 & URDF", "Robot Control", "OpenCV Vision"],
    badgeId: "embodied-ai-specialist",
  },
];

export const COURSES: Course[] = [
  // =========================================================================
  // 1. WEB DEV (FRONTEND & REACT)
  // =========================================================================
  {
    id: "web-react-nextjs-ts",
    trackId: "web-dev",
    title: "Modern React, TypeScript & Next.js Mastery",
    instructor: "freeCodeCamp / Dave Gray / Mosh",
    level: "Beginner",
    prerequisites: ["HTML & CSS", "JavaScript Basics"],
    description:
      "Step-by-step path from React components and TypeScript fundamentals to full-stack Next.js App Router architecture.",
    outcomes: [
      "Build modular React UIs with hooks and component state",
      "Type components, props, and async APIs safely with TypeScript",
      "Ship fast server and client routes using Next.js App Router",
    ],
    totalHours: 12.3,
    lectures: [
      {
        id: "web-1",
        courseId: "web-react-nextjs-ts",
        index: 1,
        title: "React Tutorial for Beginners",
        summary:
          "Core React concepts including JSX, components, props, state management, and building interactive UIs.",
        youtubeId: "SqcY0GlETPk",
        durationSeconds: 4804,
        estimatedSizeMb: 280,
        keyConcepts: ["Components", "JSX", "Props & State", "Event Handling"],
        chapters: [
          { id: "c1", title: "Introduction & Setup", startSeconds: 0 },
          { id: "c2", title: "Creating Your First Component", startSeconds: 900 },
          { id: "c3", title: "Managing State & Props", startSeconds: 2400 },
          { id: "c4", title: "Building Reusable UI Controls", startSeconds: 3600 },
        ],
      },
      {
        id: "web-2",
        courseId: "web-react-nextjs-ts",
        index: 2,
        title: "React & TypeScript – Course for Beginners",
        summary:
          "Apply TypeScript to real React hooks, reducer patterns, refs, and strongly typed component interfaces.",
        youtubeId: "FJDVKeh7RJI",
        durationSeconds: 5579,
        estimatedSizeMb: 325,
        keyConcepts: ["Typed Props", "useState & useReducer", "Interfaces", "Refs"],
        chapters: [
          { id: "c1", title: "TypeScript Setup in React", startSeconds: 0 },
          { id: "c2", title: "Basic Types & Interfaces", startSeconds: 1200 },
          { id: "c3", title: "Typing Hooks & State", startSeconds: 2700 },
          { id: "c4", title: "Project Walkthrough", startSeconds: 4100 },
        ],
      },
      {
        id: "web-3",
        courseId: "web-react-nextjs-ts",
        index: 3,
        title: "TypeScript Full Course for Beginners (8 Hours)",
        summary:
          "Complete TypeScript deep dive covering types, narrowing, generics, utility types, and React integration.",
        youtubeId: "gieEQFIfgYc",
        durationSeconds: 30117,
        estimatedSizeMb: 640,
        keyConcepts: ["Type Narrowing", "Generics", "Utility Types", "TS Config"],
        chapters: [
          { id: "c1", title: "Starter Setup & Basic Types", startSeconds: 0 },
          { id: "c2", title: "Arrays, Objects & Functions", startSeconds: 5400 },
          { id: "c3", title: "Classes, Interfaces & Generics", startSeconds: 14400 },
          { id: "c4", title: "TypeScript with React", startSeconds: 22800 },
        ],
      },
      {
        id: "web-4",
        courseId: "web-react-nextjs-ts",
        index: 4,
        title: "Next.js Tutorial for Beginners (App Router & TypeScript)",
        summary:
          "Master Next.js App Router layouts, Server vs Client Components, routing, styling, and production builds.",
        youtubeId: "ZVnjOPwW4ZA",
        durationSeconds: 3775,
        estimatedSizeMb: 220,
        keyConcepts: ["App Router", "Server Components", "Routing", "Optimization"],
        chapters: [
          { id: "c1", title: "Next.js Project Structure", startSeconds: 0 },
          { id: "c2", title: "Routing & Navigation", startSeconds: 950 },
          { id: "c3", title: "Server vs Client Components", startSeconds: 1900 },
          { id: "c4", title: "Data Fetching & Styling", startSeconds: 2850 },
        ],
      },
    ],
  },

  // =========================================================================
  // 2. BACKEND & DISTRIBUTED SYSTEMS
  // =========================================================================
  {
    id: "backend-node-system-design",
    trackId: "backend-systems",
    title: "Node.js, Express APIs & Distributed System Design",
    instructor: "Traversy Media / freeCodeCamp / NeetCode",
    level: "Intermediate",
    prerequisites: ["JavaScript", "HTTP Basics"],
    description:
      "Learn server-side Node.js and Express REST APIs before scaling up to load balancing, caching, and distributed system design.",
    outcomes: [
      "Build RESTful APIs with Express, routing, and authentication",
      "Design scalable services using load balancers, caches, and queues",
      "Reason clearly about system trade-offs in production architectures",
    ],
    totalHours: 11.4,
    lectures: [
      {
        id: "be-1",
        courseId: "backend-node-system-design",
        index: 1,
        title: "Node.js Crash Course",
        summary:
          "Core Node.js runtime architecture, modules, file system, events, HTTP server creation, and deployment basics.",
        youtubeId: "fBNz5xF-Kx4",
        durationSeconds: 5407,
        estimatedSizeMb: 310,
        keyConcepts: ["Node Runtime", "FS & Path", "HTTP Server", "Events"],
        chapters: [
          { id: "c1", title: "What is Node.js & Setup", startSeconds: 0 },
          { id: "c2", title: "Core Modules & File System", startSeconds: 1500 },
          { id: "c3", title: "Building an HTTP Server", startSeconds: 3200 },
          { id: "c4", title: "Routing & Static Assets", startSeconds: 4300 },
        ],
      },
      {
        id: "be-2",
        courseId: "backend-node-system-design",
        index: 2,
        title: "Node.js and Express.js – Full Course",
        summary:
          "Hands-on backend engineering building full REST APIs, middleware pipelines, error handlers, and JWT auth.",
        youtubeId: "Oe421EPjeBE",
        durationSeconds: 29807,
        estimatedSizeMb: 620,
        keyConcepts: ["Express Middleware", "REST APIs", "JWT Auth", "MongoDB"],
        chapters: [
          { id: "c1", title: "Node Fundamentals & Async Patterns", startSeconds: 0 },
          { id: "c2", title: "Express Routing & Middleware", startSeconds: 8400 },
          { id: "c3", title: "Task Manager & Store API", startSeconds: 16800 },
          { id: "c4", title: "JWT Authentication & Jobs API", startSeconds: 23400 },
        ],
      },
      {
        id: "be-3",
        courseId: "backend-node-system-design",
        index: 3,
        title: "20 System Design Concepts Explained",
        summary:
          "Concise walkthrough of DNS, CDNs, load balancers, sharding, replication, caching, and message queues.",
        youtubeId: "i53Gi_K3o7I",
        durationSeconds: 700,
        estimatedSizeMb: 65,
        keyConcepts: ["Load Balancers", "Caching", "Sharding", "Message Queues"],
        chapters: [
          { id: "c1", title: "Scaling, CDNs & DNS", startSeconds: 0 },
          { id: "c2", title: "Proxies, Load Balancing & Hashing", startSeconds: 240 },
          { id: "c3", title: "Database Replication & Sharding", startSeconds: 480 },
        ],
      },
      {
        id: "be-4",
        courseId: "backend-node-system-design",
        index: 4,
        title: "System Design – Step By Step Guide",
        summary:
          "End-to-end distributed architecture blueprint covering capacity estimation, data models, partitioning, and bottlenecks.",
        youtubeId: "bUHFg8CZFws",
        durationSeconds: 5010,
        estimatedSizeMb: 295,
        keyConcepts: ["High Availability", "CAP Theorem", "Consistent Hashing", "Queues"],
        chapters: [
          { id: "c1", title: "Requirements & Scale Estimation", startSeconds: 0 },
          { id: "c2", title: "API & Storage Design", startSeconds: 1400 },
          { id: "c3", title: "Scaling Read & Write Paths", startSeconds: 2900 },
          { id: "c4", title: "Fault Tolerance & Monitoring", startSeconds: 4100 },
        ],
      },
    ],
  },

  // =========================================================================
  // 3. AI SYSTEMS & LLMs
  // =========================================================================
  {
    id: "ai-karpathy-neural-llms",
    trackId: "ai-llms",
    title: "Neural Networks, GPT & Agentic AI Workflows",
    instructor: "Andrej Karpathy / freeCodeCamp",
    level: "Intermediate",
    prerequisites: ["Python Basics", "High School Math"],
    description:
      "Build backpropagation, language models, and GPT transformers from scratch with Andrej Karpathy, then engineer agentic AI systems.",
    outcomes: [
      "Implement autograd and backpropagation from scratch in Python",
      "Construct multi-head causal self-attention and transformer blocks",
      "Design autonomous agent workflows and tool-calling pipelines",
    ],
    totalHours: 31.6,
    lectures: [
      {
        id: "ai-1",
        courseId: "ai-karpathy-neural-llms",
        index: 1,
        title: "Building micrograd: Intro to Neural Networks & Backprop",
        summary:
          "Construct a scalar-valued autograd engine and multi-layer perceptron from scratch to demystify backpropagation.",
        youtubeId: "VMj-3S1tku0",
        durationSeconds: 8752,
        estimatedSizeMb: 440,
        keyConcepts: ["Autograd", "Backpropagation", "Gradients", "MLP"],
        chapters: [
          { id: "c1", title: "Derivatives & Intuition", startSeconds: 0 },
          { id: "c2", title: "Building Value & Computation Graph", startSeconds: 2400 },
          { id: "c3", title: "Backward Pass Automation", startSeconds: 5200 },
          { id: "c4", title: "Training a Neural Net", startSeconds: 7100 },
        ],
      },
      {
        id: "ai-2",
        courseId: "ai-karpathy-neural-llms",
        index: 2,
        title: "Building makemore: Intro to Language Modeling",
        summary:
          "Transition from bigram count tables to PyTorch tensor operations and neural character-level language modeling.",
        youtubeId: "PaCmpygFfXo",
        durationSeconds: 7065,
        estimatedSizeMb: 380,
        keyConcepts: ["Bigram Model", "PyTorch Tensors", "Negative Log Likelihood", "Sampling"],
        chapters: [
          { id: "c1", title: "Character Dataset & Bigram Counts", startSeconds: 0 },
          { id: "c2", title: "Sampling & Vectorized PyTorch", startSeconds: 2100 },
          { id: "c3", title: "Neural Network Formulation", startSeconds: 4500 },
        ],
      },
      {
        id: "ai-3",
        courseId: "ai-karpathy-neural-llms",
        index: 3,
        title: "Let's Build GPT: From Scratch, in Code",
        summary:
          "Implement the full Transformer decoder (nanoGPT) with causal self-attention heads, residual connections, and LayerNorm.",
        youtubeId: "kCc8FmEb1nY",
        durationSeconds: 6980,
        estimatedSizeMb: 375,
        keyConcepts: ["Self-Attention", "Multi-Head", "Transformer Block", "GPT"],
        chapters: [
          { id: "c1", title: "Tokenization & Bigram Baseline", startSeconds: 0 },
          { id: "c2", title: "Mathematical Trick in Self-Attention", startSeconds: 2100 },
          { id: "c3", title: "Multi-Head Attention & FeedForward", startSeconds: 4250 },
          { id: "c4", title: "Scaling & Text Generation", startSeconds: 5800 },
        ],
      },
      {
        id: "ai-4",
        courseId: "ai-karpathy-neural-llms",
        index: 4,
        title: "Intro to Large Language Models & Agentic AI Workflows",
        summary:
          "Mental model of LLM pretraining, RLHF alignment, tool use, and end-to-end Agentic AI systems with LangGraph.",
        youtubeId: "zjkBMFhNj_g",
        durationSeconds: 3588,
        estimatedSizeMb: 215,
        keyConcepts: ["Pretraining", "Fine-Tuning", "Tool Use", "LLM Security"],
        chapters: [
          { id: "c1", title: "Compression View of Pretraining", startSeconds: 0 },
          { id: "c2", title: "Fine-Tuning & Assistant Persona", startSeconds: 1120 },
          { id: "c3", title: "LLM OS & Tool Calling", startSeconds: 2150 },
          { id: "c4", title: "Security & Guardrails", startSeconds: 2890 },
        ],
      },
      {
        id: "ai-5",
        courseId: "ai-karpathy-neural-llms",
        index: 5,
        title: "Agentic AI – Complete Course for Beginners",
        summary:
          "Comprehensive guide to building reliable AI agents, structured tool loops, memory, and multi-step orchestration.",
        youtubeId: "Zy7EXDONlTY",
        durationSeconds: 87352,
        estimatedSizeMb: 780,
        keyConcepts: ["AI Agents", "LangGraph", "RAG Tools", "Orchestration"],
        chapters: [
          { id: "c1", title: "Agent Foundations & Tool Calling", startSeconds: 0 },
          { id: "c2", title: "State Graphs & Memory", startSeconds: 18000 },
          { id: "c3", title: "RAG Integration & Multi-Agent Patterns", startSeconds: 45000 },
        ],
      },
    ],
  },

  // =========================================================================
  // 4. DATA STRUCTURES & ALGORITHMS / CS FUNDAMENTALS
  // =========================================================================
  {
    id: "cs50-dsa-algorithms",
    trackId: "dsa-cs",
    title: "Harvard CS50, Data Structures & Graph Algorithms",
    instructor: "Harvard CS50 / freeCodeCamp / Mosh",
    level: "Beginner",
    prerequisites: ["None (Starts from Scratch)"],
    description:
      "Build rock-solid computer science foundations from Harvard CS50 through arrays, trees, heaps, and Google-level graph algorithms.",
    outcomes: [
      "Understand memory, pointers, Big-O complexity, and recursion",
      "Implement linked lists, stacks, queues, trees, and hash tables",
      "Solve shortest-path, topological sort, and network flow graph problems",
    ],
    totalHours: 41.0,
    lectures: [
      {
        id: "dsa-1",
        courseId: "cs50-dsa-algorithms",
        index: 1,
        title: "Harvard CS50 – Full Computer Science University Course",
        summary:
          "Harvard's flagship intro covering C, memory, algorithms, data structures, Python, SQL, and web fundamentals.",
        youtubeId: "8mAITcNt710",
        durationSeconds: 89497,
        estimatedSizeMb: 790,
        keyConcepts: ["C & Memory", "Algorithms", "Python", "CS Fundamentals"],
        chapters: [
          { id: "c1", title: "Computational Thinking & C", startSeconds: 0 },
          { id: "c2", title: "Arrays, Algorithms & Memory", startSeconds: 18000 },
          { id: "c3", title: "Data Structures & Python", startSeconds: 45000 },
          { id: "c4", title: "SQL, HTML/CSS & Flask", startSeconds: 68000 },
        ],
      },
      {
        id: "dsa-2",
        courseId: "cs50-dsa-algorithms",
        index: 2,
        title: "Data Structures and Algorithms for Beginners",
        summary:
          "Clear, visual introduction to Big-O notation, arrays, linked lists, stacks, queues, and hash tables.",
        youtubeId: "BBpAmxU_NQo",
        durationSeconds: 4722,
        estimatedSizeMb: 270,
        keyConcepts: ["Big-O", "Arrays", "Linked Lists", "Stacks & Queues"],
        chapters: [
          { id: "c1", title: "Big-O Time & Space Complexity", startSeconds: 0 },
          { id: "c2", title: "Dynamic Arrays & Linked Lists", startSeconds: 1400 },
          { id: "c3", title: "Stacks, Queues & Hash Tables", startSeconds: 3100 },
        ],
      },
      {
        id: "dsa-3",
        courseId: "cs50-dsa-algorithms",
        index: 3,
        title: "Data Structures Easy to Advanced Course",
        summary:
          "In-depth implementation of priority queues, Union-Find, binary search trees, Fenwick trees, and balanced AVL trees.",
        youtubeId: "RBSGKlAvoiM",
        durationSeconds: 28997,
        estimatedSizeMb: 590,
        keyConcepts: ["Binary Heaps", "Union-Find", "BST & AVL", "Suffix Arrays"],
        chapters: [
          { id: "c1", title: "Static/Dynamic Arrays & Linked Lists", startSeconds: 0 },
          { id: "c2", title: "Priority Queues & Union-Find", startSeconds: 7200 },
          { id: "c3", title: "Binary Search Trees & Hash Tables", startSeconds: 14400 },
          { id: "c4", title: "Fenwick Trees & Balanced Trees", startSeconds: 21600 },
        ],
      },
      {
        id: "dsa-4",
        courseId: "cs50-dsa-algorithms",
        index: 4,
        title: "Algorithms Course – Graph Theory Tutorial",
        summary:
          "Master BFS, DFS, Dijkstra, Bellman-Ford, Floyd-Warshall, Tarjan's SCCs, and Max Flow algorithms.",
        youtubeId: "09_LlHjoEiY",
        durationSeconds: 24279,
        estimatedSizeMb: 540,
        keyConcepts: ["BFS & DFS", "Dijkstra", "Topological Sort", "Max Flow"],
        chapters: [
          { id: "c1", title: "Graph Representations & Traversal", startSeconds: 0 },
          { id: "c2", title: "Topological Sort & Shortest Paths", startSeconds: 7200 },
          { id: "c3", title: "Bridges, Articulation Points & SCCs", startSeconds: 14400 },
          { id: "c4", title: "Traveling Salesman & Network Flow", startSeconds: 19200 },
        ],
      },
    ],
  },

  // =========================================================================
  // 5. MOBILE ENGINEERING
  // =========================================================================
  {
    id: "mobile-cross-platform-android",
    trackId: "mobile-eng",
    title: "React Native, Native Android & Flutter Engineering",
    instructor: "freeCodeCamp / Programming with Mosh",
    level: "Intermediate",
    prerequisites: ["JavaScript or Java/Dart Basics"],
    description:
      "Learn cross-platform React Native and Flutter workflows alongside native Android architecture fundamentals.",
    outcomes: [
      "Build responsive mobile UIs for iOS and Android using React Native",
      "Understand Android activities, layouts, RecyclerView, and lifecycle hooks",
      "Manage cross-platform navigation, local persistence, and native APIs",
    ],
    totalHours: 50.4,
    lectures: [
      {
        id: "mob-1",
        courseId: "mobile-cross-platform-android",
        index: 1,
        title: "React Native Tutorial for Beginners",
        summary:
          "Build cross-platform iOS and Android apps with React Native core components, flexbox layouts, and Expo tooling.",
        youtubeId: "0-S5a0eXPoc",
        durationSeconds: 7590,
        estimatedSizeMb: 410,
        keyConcepts: ["Expo CLI", "Core Components", "Flexbox Layout", "Platform APIs"],
        chapters: [
          { id: "c1", title: "Expo Setup & Simulators", startSeconds: 0 },
          { id: "c2", title: "Core Views, Text & Images", startSeconds: 1900 },
          { id: "c3", title: "Responsive Layouts & Styling", startSeconds: 4100 },
          { id: "c4", title: "Building Your First Screen", startSeconds: 5900 },
        ],
      },
      {
        id: "mob-2",
        courseId: "mobile-cross-platform-android",
        index: 2,
        title: "Android Development for Beginners – Full Course",
        summary:
          "Native Android fundamentals covering Android Studio, Activities, Material UI, RecyclerView, and local persistence.",
        youtubeId: "fis26HvvDII",
        durationSeconds: 41786,
        estimatedSizeMb: 680,
        keyConcepts: ["Android Studio", "Activities", "Material UI", "RecyclerView"],
        chapters: [
          { id: "c1", title: "Android Studio & Project Anatomy", startSeconds: 0 },
          { id: "c2", title: "UI Layouts & User Interaction", startSeconds: 10800 },
          { id: "c3", title: "Lists, Intents & Lifecycle", startSeconds: 22000 },
          { id: "c4", title: "Background Tasks & App Architecture", startSeconds: 33000 },
        ],
      },
      {
        id: "mob-3",
        courseId: "mobile-cross-platform-android",
        index: 3,
        title: "Flutter Course for Beginners – Cross-Platform App Development",
        summary:
          "End-to-end cross-platform mobile development covering Dart, Flutter widget trees, state management, and Firebase.",
        youtubeId: "VPvVD8t02U8",
        durationSeconds: 131962,
        estimatedSizeMb: 850,
        keyConcepts: ["Dart Language", "Widget Tree", "State Management", "Deployment"],
        chapters: [
          { id: "c1", title: "Dart Language Crash Course", startSeconds: 0 },
          { id: "c2", title: "Flutter Widgets & Navigation", startSeconds: 36000 },
          { id: "c3", title: "State Management & Backend Auth", startSeconds: 78000 },
          { id: "c4", title: "Testing & App Store Release", startSeconds: 108000 },
        ],
      },
    ],
  },

  // =========================================================================
  // 6. CLOUD & DEVOPS
  // =========================================================================
  {
    id: "cloud-docker-k8s-aws",
    trackId: "cloud-devops",
    title: "Docker, Kubernetes, CI/CD & AWS Cloud Infrastructure",
    instructor: "TechWorld with Nana / freeCodeCamp",
    level: "Intermediate",
    prerequisites: ["Command Line Basics", "Git Fundamentals"],
    description:
      "Master modern DevOps: package apps with Docker, orchestrate clusters on Kubernetes, automate GitHub Actions, and deploy on AWS.",
    outcomes: [
      "Containerize multi-service applications using Dockerfiles & Compose",
      "Deploy pods, services, ConfigMaps, and Ingress on Kubernetes",
      "Automate builds and container pushes with GitHub Actions CI/CD",
    ],
    totalHours: 21.2,
    lectures: [
      {
        id: "ops-1",
        courseId: "cloud-docker-k8s-aws",
        index: 1,
        title: "Docker Tutorial for Beginners (3-Hour Full Course)",
        summary:
          "Images vs containers, Dockerfiles, port binding, volumes, private registries, and multi-container Docker Compose.",
        youtubeId: "3c-iBn73dDE",
        durationSeconds: 9975,
        estimatedSizeMb: 460,
        keyConcepts: ["Containers", "Dockerfiles", "Volumes", "Docker Compose"],
        chapters: [
          { id: "c1", title: "What is Docker & Installing Locally", startSeconds: 0 },
          { id: "c2", title: "Images, Containers & Debugging", startSeconds: 2600 },
          { id: "c3", title: "Docker Compose & Networking", startSeconds: 5600 },
          { id: "c4", title: "Writing Optimized Dockerfiles", startSeconds: 7900 },
        ],
      },
      {
        id: "ops-2",
        courseId: "cloud-docker-k8s-aws",
        index: 2,
        title: "Kubernetes Tutorial for Beginners (4-Hour Full Course)",
        summary:
          "Kubernetes architecture, Pods, Services, Ingress, ConfigMaps, Secrets, StatefulSets, and Minikube deployment.",
        youtubeId: "X48VuDVv0do",
        durationSeconds: 13015,
        estimatedSizeMb: 520,
        keyConcepts: ["Pods & Services", "Ingress", "ConfigMaps", "StatefulSets"],
        chapters: [
          { id: "c1", title: "Kubernetes Architecture Explained", startSeconds: 0 },
          { id: "c2", title: "Main Components: Pods, Services, Ingress", startSeconds: 3200 },
          { id: "c3", title: "YAML Configuration & Minikube", startSeconds: 6800 },
          { id: "c4", title: "Volumes, StatefulSets & Helm", startSeconds: 10200 },
        ],
      },
      {
        id: "ops-3",
        courseId: "cloud-docker-k8s-aws",
        index: 3,
        title: "GitHub Actions Tutorial – CI/CD Pipeline with Docker",
        summary:
          "Build automated testing, Docker image builds, and registry deployment workflows triggered by Git pushes.",
        youtubeId: "R8_veQiYBjI",
        durationSeconds: 1950,
        estimatedSizeMb: 140,
        keyConcepts: ["GitHub Actions", "Workflows", "CI/CD", "Automated Builds"],
        chapters: [
          { id: "c1", title: "Workflow Events, Jobs & Runners", startSeconds: 0 },
          { id: "c2", title: "Testing & Building Artifacts", startSeconds: 680 },
          { id: "c3", title: "Pushing Docker Images Automatically", startSeconds: 1320 },
        ],
      },
      {
        id: "ops-4",
        courseId: "cloud-docker-k8s-aws",
        index: 4,
        title: "AWS Certified Cloud Practitioner Course (CLF-C02)",
        summary:
          "Complete cloud infrastructure guide covering IAM, VPC networking, EC2 compute, S3 storage, RDS, and serverless AWS.",
        youtubeId: "NhDYbskXRgc",
        durationSeconds: 51472,
        estimatedSizeMb: 710,
        keyConcepts: ["IAM & Security", "EC2 & VPC", "S3 & RDS", "Cloud Architecture"],
        chapters: [
          { id: "c1", title: "Cloud Computing & Global Infra", startSeconds: 0 },
          { id: "c2", title: "IAM, Compute (EC2/Lambda) & Storage", startSeconds: 14000 },
          { id: "c3", title: "Networking, Databases & Billing", startSeconds: 32000 },
        ],
      },
    ],
  },

  // =========================================================================
  // 7. DATABASE SYSTEMS
  // =========================================================================
  {
    id: "db-sql-postgres-nosql",
    trackId: "database-systems",
    title: "SQL, PostgreSQL, MySQL & MongoDB Architecture",
    instructor: "freeCodeCamp / Fireship / Web Dev Simplified",
    level: "Beginner",
    prerequisites: ["Basic Programming"],
    description:
      "Master relational data modeling, joins, aggregations, PostgreSQL tooling, MySQL indexing, and NoSQL document design with MongoDB.",
    outcomes: [
      "Write clean SQL queries with joins, subqueries, and aggregations",
      "Design normalized PostgreSQL & MySQL schemas with proper indexes",
      "Model flexible document collections and schemas in MongoDB",
    ],
    totalHours: 9.5,
    lectures: [
      {
        id: "db-1",
        courseId: "db-sql-postgres-nosql",
        index: 1,
        title: "SQL Tutorial – Full Database Course for Beginners",
        summary:
          "Relational database design, primary/foreign keys, CRUD operations, joins, unions, triggers, and ER diagrams.",
        youtubeId: "HXV3zeQKqGY",
        durationSeconds: 15639,
        estimatedSizeMb: 540,
        keyConcepts: ["Relational Schema", "SQL Joins", "Aggregations", "ER Diagrams"],
        chapters: [
          { id: "c1", title: "Tables, Keys & Creating Databases", startSeconds: 0 },
          { id: "c2", title: "SELECT Queries, Filtering & Functions", startSeconds: 4200 },
          { id: "c3", title: "Joins, Nested Queries & Triggers", startSeconds: 9200 },
          { id: "c4", title: "Designing an ER Diagram", startSeconds: 13000 },
        ],
      },
      {
        id: "db-2",
        courseId: "db-sql-postgres-nosql",
        index: 2,
        title: "Learn PostgreSQL Tutorial – Full Course for Beginners",
        summary:
          "Hands-on PostgreSQL administration, psql CLI, constraints, grouping, foreign keys, and CSV imports/exports.",
        youtubeId: "qw--VYLpxG4",
        durationSeconds: 15574,
        estimatedSizeMb: 535,
        keyConcepts: ["PostgreSQL", "psql CLI", "Constraints", "UUIDs & Dates"],
        chapters: [
          { id: "c1", title: "Installing Postgres & psql CLI", startSeconds: 0 },
          { id: "c2", title: "Filtering, Grouping & Aggregations", startSeconds: 4500 },
          { id: "c3", title: "Constraints, Joins & Foreign Keys", startSeconds: 9800 },
          { id: "c4", title: "Sequences, Extensions & UUIDs", startSeconds: 13200 },
        ],
      },
      {
        id: "db-3",
        courseId: "db-sql-postgres-nosql",
        index: 3,
        title: "MySQL – The Basics (Learn SQL in 23 Easy Steps)",
        summary:
          "Fast-paced breakdown of MySQL tables, data types, B-Tree indexes, joins, and real-world relational patterns.",
        youtubeId: "Cz3WcZLRaWc",
        durationSeconds: 1037,
        estimatedSizeMb: 95,
        keyConcepts: ["MySQL", "Indexes", "Foreign Keys", "Query Speed"],
        chapters: [
          { id: "c1", title: "Relational Tables & Data Types", startSeconds: 0 },
          { id: "c2", title: "Indexes & Query Performance", startSeconds: 420 },
          { id: "c3", title: "Joins & Real-World Schema", startSeconds: 740 },
        ],
      },
      {
        id: "db-4",
        courseId: "db-sql-postgres-nosql",
        index: 4,
        title: "MongoDB Crash Course",
        summary:
          "NoSQL document storage fundamentals, collections, CRUD queries, operators, projections, and indexing in MongoDB.",
        youtubeId: "ofme2o29ngU",
        durationSeconds: 1798,
        estimatedSizeMb: 135,
        keyConcepts: ["NoSQL Documents", "CRUD Operations", "Query Operators", "Collections"],
        chapters: [
          { id: "c1", title: "Documents vs Relational Tables", startSeconds: 0 },
          { id: "c2", title: "MongoDB Shell & CRUD", startSeconds: 560 },
          { id: "c3", title: "Complex Filters & Updates", startSeconds: 1200 },
        ],
      },
    ],
  },

  // =========================================================================
  // 8. ROBOTICS & PHYSICAL AI
  // =========================================================================
  {
    id: "robotics-ros2-vision",
    trackId: "robotics-ai",
    title: "ROS 2 Mobile Robotics, URDF & Computer Vision",
    instructor: "Articulated Robotics / freeCodeCamp",
    level: "Intermediate",
    prerequisites: ["Python or C++ Basics", "Linux Terminal"],
    description:
      "Design and simulate mobile robots in ROS 2 using URDF, Gazebo, ros2_control hardware interfaces, and Python OpenCV vision.",
    outcomes: [
      "Model robot links, joints, and sensors cleanly using URDF/Xacro",
      "Simulate and drive differential-drive robots with ROS 2 & Gazebo",
      "Process real-time camera feeds for detection and tracking with OpenCV",
    ],
    totalHours: 5.1,
    lectures: [
      {
        id: "rob-1",
        courseId: "robotics-ros2-vision",
        index: 1,
        title: "Mobile Robotics & ROS 2 System Overview",
        summary:
          "How real physical robots combine ROS 2 software nodes, motor controllers, lidar/camera sensors, and simulation.",
        youtubeId: "OWeLUSzxMsw",
        durationSeconds: 954,
        estimatedSizeMb: 90,
        keyConcepts: ["ROS 2 Architecture", "Hardware Stack", "Sensors", "Simulation"],
        chapters: [
          { id: "c1", title: "Why Build a ROS 2 Mobile Robot", startSeconds: 0 },
          { id: "c2", title: "Compute, Actuators & Sensors Overview", startSeconds: 420 },
        ],
      },
      {
        id: "rob-2",
        courseId: "robotics-ros2-vision",
        index: 2,
        title: "Creating a 3D Robot Model with URDF",
        summary:
          "Build kinematic links, joints, inertia tensors, and Xacro macros to visualize your robot in RViz.",
        youtubeId: "BcjHyhV0kIs",
        durationSeconds: 1638,
        estimatedSizeMb: 130,
        keyConcepts: ["URDF", "Xacro", "TF2 Transforms", "RViz"],
        chapters: [
          { id: "c1", title: "Links, Joints & Coordinate Frames", startSeconds: 0 },
          { id: "c2", title: "Differential Drive Chassis & Wheels", startSeconds: 760 },
          { id: "c3", title: "Visualizing Transforms in RViz", startSeconds: 1280 },
        ],
      },
      {
        id: "rob-3",
        courseId: "robotics-ros2-vision",
        index: 3,
        title: "Driving Your Virtual Robot in ROS 2 & Gazebo",
        summary:
          "Add physics plugins and differential drive controllers to teleoperate and simulate robots in Gazebo.",
        youtubeId: "IjFcr5r0nMs",
        durationSeconds: 1376,
        estimatedSizeMb: 115,
        keyConcepts: ["Gazebo Physics", "cmd_vel", "Odometry", "Teleop"],
        chapters: [
          { id: "c1", title: "Gazebo Tags & Collision Meshes", startSeconds: 0 },
          { id: "c2", title: "Differential Drive Plugin Setup", startSeconds: 650 },
          { id: "c3", title: "Driving with Keyboard Teleop", startSeconds: 1050 },
        ],
      },
      {
        id: "rob-4",
        courseId: "robotics-ros2-vision",
        index: 4,
        title: "ROS 2 Control Systems & Hardware Interfaces",
        summary:
          "Connect ros2_control controller managers to simulated actuators and real robot motor hardware.",
        youtubeId: "8ByoP_oSdno",
        durationSeconds: 1057,
        estimatedSizeMb: 98,
        keyConcepts: ["ros2_control", "Controller Manager", "Joint States", "Feedback"],
        chapters: [
          { id: "c1", title: "Hardware Interface Concepts", startSeconds: 0 },
          { id: "c2", title: "Configuring Joint Controllers", startSeconds: 520 },
        ],
      },
      {
        id: "rob-5",
        courseId: "robotics-ros2-vision",
        index: 5,
        title: "OpenCV Course – Full Computer Vision Tutorial with Python",
        summary:
          "Image transformations, edge detection, contours, color spaces, and real-time object/face detection with OpenCV.",
        youtubeId: "oXlwWbU8l2o",
        durationSeconds: 13302,
        estimatedSizeMb: 495,
        keyConcepts: ["OpenCV", "Edge Detection", "Contours", "Object Recognition"],
        chapters: [
          { id: "c1", title: "Reading Images, Video & Rescaling", startSeconds: 0 },
          { id: "c2", title: "Blurring, Edge Cascades & Contours", startSeconds: 3600 },
          { id: "c3", title: "Color Spaces, Masking & Thresholding", startSeconds: 7800 },
          { id: "c4", title: "Face & Object Detection Models", startSeconds: 10800 },
        ],
      },
    ],
  },
];

export const MILESTONE_BADGES: MilestoneBadge[] = [
  {
    id: "junior-architect",
    title: "Junior Architect",
    subtitle: "Complete Web Dev, Backend, Databases, or Cloud & DSA lessons",
    trackIds: ["web-dev", "backend-systems", "dsa-cs", "database-systems", "cloud-devops"],
    requiredLectures: 3,
    requiredHours: 1.5,
    accentHex: "#00E5FF",
  },
  {
    id: "autonomous-agent-builder",
    title: "Autonomous Agent Builder",
    subtitle: "Finish AI Systems & LLMs lessons on neural nets, GPT, and agents",
    trackIds: ["ai-llms"],
    requiredLectures: 3,
    requiredHours: 1.5,
    accentHex: "#6366F1",
  },
  {
    id: "embodied-ai-specialist",
    title: "Embodied AI Specialist",
    subtitle: "Complete Robotics & Physical AI lessons on ROS 2 and OpenCV",
    trackIds: ["robotics-ai"],
    requiredLectures: 3,
    requiredHours: 1.5,
    accentHex: "#22D3EE",
  },
];

export function getCourseById(courseId: string): Course | undefined {
  return COURSES.find((c) => c.id === courseId);
}

export function getCourseWatchHref(
  course: Pick<Course, "id" | "isCustom">,
  lectureId?: string,
): string {
  if (course.isCustom) {
    const params = new URLSearchParams({ course: course.id });
    if (lectureId) params.set("lecture", lectureId);
    return `/watch/custom?${params.toString()}`;
  }
  return lectureId
    ? `/watch/${course.id}?lecture=${encodeURIComponent(lectureId)}`
    : `/watch/${course.id}`;
}

export function getTrackById(trackId: TrackId): TechTrack | undefined {
  return TECH_TRACKS.find((t) => t.id === trackId);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}
