import type { Course, MilestoneBadge, TechTrack, TrackId } from "@/types/mytube";

export const TECH_TRACKS: TechTrack[] = [
  {
    id: "fullstack-web",
    code: "Web",
    title: "Web Development",
    shortTitle: "Web Dev",
    tagline:
      "Learn how websites render, build modern React apps, and scale backend services cleanly.",
    accentHex: "#00E5FF",
    topics: [
      "HTML & CSS Layout",
      "Modern JavaScript & React",
      "Backend APIs",
      "Scaling Websites",
    ],
    badgeId: "junior-architect",
  },
  {
    id: "artificial-intelligence",
    code: "AI",
    title: "AI & Intelligent Systems",
    shortTitle: "AI Systems",
    tagline:
      "Understand language models, build document search (RAG), and design smart AI assistants.",
    accentHex: "#6366F1",
    topics: [
      "How LLMs Work",
      "Document Search (RAG)",
      "AI Tool Use",
      "Multi-Agent Teams",
    ],
    badgeId: "autonomous-agent-builder",
  },
  {
    id: "embodied-ai",
    code: "Robotics",
    title: "Robotics & Hardware AI",
    shortTitle: "Robotics AI",
    tagline:
      "Program robots with ROS 2, control motion, and connect 3D vision to physical actions.",
    accentHex: "#22D3EE",
    topics: [
      "ROS 2 Basics",
      "Robot Motion",
      "3D Vision & Mapping",
      "Vision-Action Models",
    ],
    badgeId: "embodied-ai-specialist",
  },
  {
    id: "systems-dsa",
    code: "Core",
    title: "Core Programming & Data Structures",
    shortTitle: "Core & DSA",
    tagline:
      "Master fast C++ memory management, operating system fundamentals, and classic algorithms.",
    accentHex: "#818CF8",
    topics: [
      "C++ & Memory",
      "Fast Data Layouts",
      "Graphs & Algorithms",
      "Operating Systems",
    ],
    badgeId: "junior-architect",
  },
];

export const COURSES: Course[] = [
  // =========================================================================
  // TRACK 1: FULL-STACK WEB ARCHITECTURE
  // =========================================================================
  {
    id: "web-runtime-react-internals",
    trackId: "fullstack-web",
    title: "Browser Rendering, Modern JS & React Architecture",
    instructor: "Frontend Systems Lab",
    level: "Beginner",
    prerequisites: ["HTML5 / CSS3", "ES2023+ JavaScript"],
    description:
      "A sequential deep dive from the browser critical rendering path and event loop microtasks to React reconciliation, Server Components, and state isolation.",
    outcomes: [
      "Eliminate layout thrashing using GPU compositing layers",
      "Understand the V8 call stack, microtask queue, and render frames",
      "Architect React 19 concurrent trees with predictable hydration",
    ],
    totalHours: 3.4,
    lectures: [
      {
        id: "web-101",
        courseId: "web-runtime-react-internals",
        index: 1,
        title: "Critical Rendering Path, CSSOM & Layout Engines",
        summary:
          "How Chromium parses HTML/CSS into DOM + CSSOM, computes layout geometry, paints layers, and composites frames at 60/120fps.",
        youtubeId: "0IsTimWaFR0",
        durationSeconds: 2640,
        estimatedSizeMb: 185,
        keyConcepts: ["DOM/CSSOM", "Reflow vs Repaint", "GPU Compositing", "CSS Containment"],
        chapters: [
          { id: "c1", title: "Tokenizing HTML & Building the DOM", startSeconds: 0 },
          { id: "c2", title: "Style Recalculation & Specificity Cost", startSeconds: 540 },
          { id: "c3", title: "Layout Geometry & Thrashing Traps", startSeconds: 1280 },
          { id: "c4", title: "Paint Records & Compositor Threads", startSeconds: 1980 },
        ],
      },
      {
        id: "web-102",
        courseId: "web-runtime-react-internals",
        index: 2,
        title: "JS Event Loop, Microtasks & Concurrent React Fiber",
        summary:
          "Dissecting libuv/browser task queues, Promise microtasks, requestAnimationFrame, and how React Fiber schedules interruptible work.",
        youtubeId: "cCOL7MC4Pl0",
        durationSeconds: 3120,
        estimatedSizeMb: 215,
        keyConcepts: ["Event Loop", "Microtask Queue", "React Fiber", "Transitions"],
        chapters: [
          { id: "c1", title: "Call Stack & Heap Allocation", startSeconds: 0 },
          { id: "c2", title: "Macrotasks vs Microtasks Ordering", startSeconds: 780 },
          { id: "c3", title: "Fiber Work-in-Progress Trees", startSeconds: 1640 },
          { id: "c4", title: "Concurrent Rendering & Hydration Boundaries", startSeconds: 2410 },
        ],
      },
      {
        id: "web-103",
        courseId: "web-runtime-react-internals",
        index: 3,
        title: "RESTful MVC Backends, Connection Pools & Edge Scaling",
        summary:
          "Designing clean MVC boundaries, idempotent REST endpoints, PostgreSQL connection pooling, Redis read-through caching, and horizontal load balancing.",
        youtubeId: "F2EqECi-80E",
        durationSeconds: 3900,
        estimatedSizeMb: 270,
        keyConcepts: ["REST Semantics", "MVC Isolation", "PgBouncer", "Consistent Hashing"],
        chapters: [
          { id: "c1", title: "Stateless API Contracts & Idempotency", startSeconds: 0 },
          { id: "c2", title: "Controller-Service-Repository Layering", startSeconds: 920 },
          { id: "c3", title: "Caching Strategies & Cache Stampedes", startSeconds: 1960 },
          { id: "c4", title: "Horizontal Scaling & Read Replicas", startSeconds: 2940 },
        ],
      },
    ],
  },
  {
    id: "distributed-web-scaling",
    trackId: "fullstack-web",
    title: "Distributed Web Systems & High-Throughput Scaling",
    instructor: "Cloud Architecture Guild",
    level: "Advanced",
    prerequisites: ["HTTP/2 & TLS", "SQL Databases"],
    description:
      "Production system design for engineering teams: rate limiting, message queues, event-driven workers, CDN invalidation, and observability.",
    outcomes: [
      "Implement token-bucket rate limiters at the gateway tier",
      "Decouple slow write paths with idempotent job queues",
      "Diagnose tail latency (p99) using distributed tracing",
    ],
    totalHours: 2.8,
    lectures: [
      {
        id: "web-201",
        courseId: "distributed-web-scaling",
        index: 1,
        title: "Reverse Proxies, L4/L7 Load Balancing & TLS Termination",
        summary:
          "Packet flow from Anycast DNS through Envoy/Nginx L7 proxies, health checks, keep-alive pools, and backpressure handling.",
        youtubeId: "K0Ta65OqQkY",
        durationSeconds: 2880,
        estimatedSizeMb: 198,
        keyConcepts: ["L4 vs L7", "TLS Handshake", "Backpressure", "Circuit Breakers"],
        chapters: [
          { id: "c1", title: "Anycast Routing & Edge POPs", startSeconds: 0 },
          { id: "c2", title: "L7 Routing & Connection Reuse", startSeconds: 740 },
          { id: "c3", title: "Circuit Breaking & Retry Storms", startSeconds: 1750 },
        ],
      },
      {
        id: "web-202",
        courseId: "distributed-web-scaling",
        index: 2,
        title: "Database Partitioning, Sharding & Eventual Consistency",
        summary:
          "Vertical vs horizontal partitioning, shard keys, B-Tree vs LSM-Tree write amplification, and CAP theorem trade-offs in practice.",
        youtubeId: "xpDnVSmNFX0",
        durationSeconds: 3420,
        estimatedSizeMb: 240,
        keyConcepts: ["Sharding", "LSM-Trees", "Write Amplification", "CAP Trade-offs"],
        chapters: [
          { id: "c1", title: "Index Locality & B-Tree Page Splits", startSeconds: 0 },
          { id: "c2", title: "Range vs Hash Sharding", startSeconds: 1090 },
          { id: "c3", title: "Outbox Pattern & CDC Streams", startSeconds: 2300 },
        ],
      },
    ],
  },

  // =========================================================================
  // TRACK 2: ARTIFICIAL INTELLIGENCE (LLMs, GenAI, RAG, Agentic AI)
  // =========================================================================
  {
    id: "llm-transformers-foundations",
    trackId: "artificial-intelligence",
    title: "LLM & Transformer Architecture From Scratch",
    instructor: "Andrej Karpathy / Neural Systems",
    level: "Advanced",
    prerequisites: ["Python & PyTorch", "Linear Algebra"],
    description:
      "Build a generative pre-trained transformer byte-by-byte: tokenization, self-attention heads, KV caching, RoPE positional embeddings, and alignment.",
    outcomes: [
      "Implement scaled dot-product multi-head attention without abstractions",
      "Calculate KV-cache memory footprints for long-context inference",
      "Understand SFT, RLHF/DPO post-training dynamics",
    ],
    totalHours: 4.5,
    lectures: [
      {
        id: "ai-101",
        courseId: "llm-transformers-foundations",
        index: 1,
        title: "Let's Build GPT: Tokenization, Embeddings & Self-Attention",
        summary:
          "Constructing a character/BPE language model from scratch, deriving causal attention masks, residual streams, and LayerNorm.",
        youtubeId: "kCc8FmEb1nY",
        durationSeconds: 6960,
        estimatedSizeMb: 460,
        keyConcepts: ["Causal Attention", "Residual Stream", "BPE Tokenizer", "Cross-Entropy"],
        chapters: [
          { id: "c1", title: "Bigram Baseline & Loss Formulation", startSeconds: 0 },
          { id: "c2", title: "Mathematical Trick in Self-Attention", startSeconds: 2100 },
          { id: "c3", title: "Multi-Head Attention & FeedForward Blocks", startSeconds: 4250 },
          { id: "c4", title: "Scaling Up & Sampling Dynamics", startSeconds: 5800 },
        ],
      },
      {
        id: "ai-102",
        courseId: "llm-transformers-foundations",
        index: 2,
        title: "Intro to Large Language Models: Inference, Scaling & Security",
        summary:
          "Mental model of LLM pre-training, compute-optimal Chinchilla scaling, tool-use emergence, and prompt-injection threat models.",
        youtubeId: "zjkBMFhNj_g",
        durationSeconds: 3540,
        estimatedSizeMb: 245,
        keyConcepts: ["Scaling Laws", "Context Window", "Tool Use", "LLM Security"],
        chapters: [
          { id: "c1", title: "Compression View of Pre-Training", startSeconds: 0 },
          { id: "c2", title: "Fine-Tuning & Assistant Persona", startSeconds: 1120 },
          { id: "c3", title: "LLM OS & Multimodal Tool Loops", startSeconds: 2150 },
          { id: "c4", title: "Jailbreaks, Data Poisoning & Guardrails", startSeconds: 2890 },
        ],
      },
    ],
  },
  {
    id: "rag-agentic-multiagent",
    trackId: "artificial-intelligence",
    title: "Production RAG, Agentic Frameworks & Multi-Agent Systems",
    instructor: "Applied Agentics Institute",
    level: "Advanced",
    prerequisites: ["LLM APIs & Embeddings", "Async TypeScript / Python"],
    description:
      "Engineer deterministic retrieval pipelines and fault-tolerant autonomous agents with structured tool calling, memory graphs, and multi-agent handoffs.",
    outcomes: [
      "Build hybrid BM25 + dense vector retrieval with cross-encoder reranking",
      "Design ReAct and plan-execute agent state machines with bounded loops",
      "Coordinate supervisor-worker multi-agent swarms with eval harnesses",
    ],
    totalHours: 3.6,
    lectures: [
      {
        id: "ai-201",
        courseId: "rag-agentic-multiagent",
        index: 1,
        title: "Hybrid RAG: Chunking, HNSW Indexes & Reranking Evals",
        summary:
          "Moving beyond naive vector search using semantic chunking, reciprocal rank fusion (RRF), cross-encoder rerankers, and RAGAS metrics.",
        youtubeId: "T-D1OfcDW1M",
        durationSeconds: 2940,
        estimatedSizeMb: 205,
        keyConcepts: ["HNSW", "Reciprocal Rank Fusion", "Cross-Encoder", "Groundedness"],
        chapters: [
          { id: "c1", title: "Why Naive Fixed-Token Chunking Fails", startSeconds: 0 },
          { id: "c2", title: "Dense + Sparse Hybrid Retrieval", startSeconds: 880 },
          { id: "c3", title: "Reranking & Citation Verification", startSeconds: 1920 },
        ],
      },
      {
        id: "ai-202",
        courseId: "rag-agentic-multiagent",
        index: 2,
        title: "Agentic Architectures: Tool Schemas, Memory & Planning",
        summary:
          "Finite state machines for autonomous agents: typed JSON schema tools, episodic vs semantic memory, reflection, and loop termination.",
        youtubeId: "sal78ACtGTc",
        durationSeconds: 3240,
        estimatedSizeMb: 225,
        keyConcepts: ["Tool Calling", "State Graphs", "Episodic Memory", "Sandboxing"],
        chapters: [
          { id: "c1", title: "Deterministic Workflows vs Autonomous Loops", startSeconds: 0 },
          { id: "c2", title: "Structured Output & Schema Validation", startSeconds: 1020 },
          { id: "c3", title: "Checkpointing & Human-in-the-Loop Gates", startSeconds: 2180 },
        ],
      },
      {
        id: "ai-203",
        courseId: "rag-agentic-multiagent",
        index: 3,
        title: "Multi-Agent Orchestration, Consensus & Eval Harnesses",
        summary:
          "Designing multi-agent topologies (hierarchical, blackboard, debate), preventing cascading hallucinations, and running regression eval suites.",
        youtubeId: "MOyl58TZ2KU",
        durationSeconds: 3480,
        estimatedSizeMb: 242,
        keyConcepts: ["Multi-Agent", "Blackboard Pattern", "Trajectory Evals", "Cost Control"],
        chapters: [
          { id: "c1", title: "Topologies & Context Isolation", startSeconds: 0 },
          { id: "c2", title: "Shared State & Conflict Resolution", startSeconds: 1180 },
          { id: "c3", title: "Automated Trajectory Benchmarking", startSeconds: 2410 },
        ],
      },
    ],
  },

  // =========================================================================
  // TRACK 3: PHYSICAL & EMBODIED AI
  // =========================================================================
  {
    id: "ros2-robotics-middleware",
    trackId: "embodied-ai",
    title: "ROS 2 Architecture, Kinematics & Real-Time Control",
    instructor: "Autonomous Robotics Lab",
    level: "Intermediate",
    prerequisites: ["C++ or Python", "Rigid Body Mechanics"],
    description:
      "Master deterministic robotic software stacks: DDS pub/sub QoS profiles, URDF kinematic chains, TF2 transforms, and PID/MPC control loops.",
    outcomes: [
      "Configure ROS 2 DDS QoS for deterministic sensor telemetry",
      "Solve forward and inverse kinematics using homogeneous transforms",
      "Build closed-loop trajectory controllers in simulation",
    ],
    totalHours: 3.1,
    lectures: [
      {
        id: "emb-101",
        courseId: "ros2-robotics-middleware",
        index: 1,
        title: "ROS 2 Internals: DDS Middleware, Executors & QoS Profiles",
        summary:
          "How ROS 2 eliminates the single-master bottleneck with DDS discovery, real-time callback groups, and intra-process zero-copy IPC.",
        youtubeId: "Gg25nGAqsNI",
        durationSeconds: 2760,
        estimatedSizeMb: 192,
        keyConcepts: ["DDS Discovery", "QoS Reliability", "Executors", "Zero-Copy IPC"],
        chapters: [
          { id: "c1", title: "From ROS 1 Master to DDS Peer Discovery", startSeconds: 0 },
          { id: "c2", title: "Nodes, Topics, Services & Actions", startSeconds: 820 },
          { id: "c3", title: "Real-Time Executors & Deterministic Timing", startSeconds: 1840 },
        ],
      },
      {
        id: "emb-102",
        courseId: "ros2-robotics-middleware",
        index: 2,
        title: "Forward & Inverse Kinematics, Jacobians & TF2 Trees",
        summary:
          "SE(3) transformation matrices, Denavit-Hartenberg parameters, velocity Jacobians, singularities, and numerical IK solvers.",
        youtubeId: "Q-H5pT7h1sE",
        durationSeconds: 3360,
        estimatedSizeMb: 235,
        keyConcepts: ["SE(3) Transforms", "DH Parameters", "Jacobian Matrix", "TF2 Tree"],
        chapters: [
          { id: "c1", title: "Rotation Matrices, Quaternions & SE(3)", startSeconds: 0 },
          { id: "c2", title: "Forward Kinematics via DH Chains", startSeconds: 1120 },
          { id: "c3", title: "Differential Kinematics & Damped Least Squares", startSeconds: 2290 },
        ],
      },
    ],
  },
  {
    id: "spatial-vision-vla",
    trackId: "embodied-ai",
    title: "Spatial AI, Visual SLAM & Vision-Language-Action Models",
    instructor: "Embodied Intelligence Group",
    level: "Advanced",
    prerequisites: ["Computer Vision Basics", "ROS 2 Fundamentals"],
    description:
      "Bridge perception and physical actuation: visual-inertial odometry, 3D Gaussian/occupancy representations, and generalist VLA robot policies.",
    outcomes: [
      "Fuse IMU pre-integration with stereo visual features for 6-DoF SLAM",
      "Represent dynamic 3D scenes via voxel grids and NeRF/3DGS",
      "Deploy quantized Vision-Language-Action policies with safety shields",
    ],
    totalHours: 3.3,
    lectures: [
      {
        id: "emb-201",
        courseId: "spatial-vision-vla",
        index: 1,
        title: "Visual SLAM, Epipolar Geometry & Factor Graph Optimization",
        summary:
          "Essential/fundamental matrices, Bundle Adjustment, loop closure detection, and GTSAM factor graphs for drift-free localization.",
        youtubeId: "z74h0yB9B3Y",
        durationSeconds: 3180,
        estimatedSizeMb: 220,
        keyConcepts: ["Epipolar Geometry", "Bundle Adjustment", "Loop Closure", "Factor Graphs"],
        chapters: [
          { id: "c1", title: "Pinhole Camera & Epipolar Constraints", startSeconds: 0 },
          { id: "c2", title: "Visual-Inertial Odometry Front-End", startSeconds: 1040 },
          { id: "c3", title: "Non-Linear Least Squares & Pose Graphs", startSeconds: 2190 },
        ],
      },
      {
        id: "emb-202",
        courseId: "spatial-vision-vla",
        index: 2,
        title: "Embodied Foundation Models: VLAs & Sim-to-Real Transfer",
        summary:
          "Tokenizing continuous robot actions, diffusion policies, domain randomization in Isaac/MuJoCo, and hardware-in-the-loop safety.",
        youtubeId: "5t1vTLU7s40",
        durationSeconds: 3540,
        estimatedSizeMb: 248,
        keyConcepts: ["VLA Policies", "Diffusion Action Heads", "Sim-to-Real", "Control Barriers"],
        chapters: [
          { id: "c1", title: "Action Chunking & Diffusion Transformers", startSeconds: 0 },
          { id: "c2", title: "Domain Randomization & Tactile Sensing", startSeconds: 1250 },
          { id: "c3", title: "Real-Time Inference & Control Barrier Functions", startSeconds: 2480 },
        ],
      },
    ],
  },

  // =========================================================================
  // TRACK 4: SYSTEMS & DSA
  // =========================================================================
  {
    id: "modern-cpp-memory",
    trackId: "systems-dsa",
    title: "Low-Level C++, Memory Management & Cache-Friendly Design",
    instructor: "Systems Engineering Collective",
    level: "Advanced",
    prerequisites: ["C/C++ Syntax", "Pointers & References"],
    description:
      "Write mechanical-sympathy C++20/23: RAII ownership semantics, custom arena/slab allocators, CPU cache line alignment, and atomics.",
    outcomes: [
      "Eliminate false sharing across CPU L1/L2 cache lines",
      "Implement arena and pool allocators for deterministic latency",
      "Reason accurately about acquire-release memory ordering",
    ],
    totalHours: 3.5,
    lectures: [
      {
        id: "sys-101",
        courseId: "modern-cpp-memory",
        index: 1,
        title: "Data-Oriented Design, Cache Lines & Memory Layout",
        summary:
          "Why pointer chasing destroys throughput, AoS vs SoA transformations, prefetching, and profiling L1/L3 cache misses.",
        youtubeId: "rX0ItVEVjHc",
        durationSeconds: 3420,
        estimatedSizeMb: 238,
        keyConcepts: ["Cache Lines", "SoA vs AoS", "False Sharing", "Data-Oriented Design"],
        chapters: [
          { id: "c1", title: "CPU Memory Hierarchy & Latency Numbers", startSeconds: 0 },
          { id: "c2", title: "Struct Padding, Alignment & Hot/Cold Split", startSeconds: 980 },
          { id: "c3", title: "Refactoring OOP Trees to Flat Arrays", startSeconds: 2210 },
        ],
      },
      {
        id: "sys-102",
        courseId: "modern-cpp-memory",
        index: 2,
        title: "Custom Allocators, Smart Pointers & Lock-Free Atomics",
        summary:
          "Building linear arenas, pmr::memory_resource, intrusive reference counting, and SPSC lock-free ring buffers in C++20.",
        youtubeId: "ZQFzMfHIxng",
        durationSeconds: 3660,
        estimatedSizeMb: 256,
        keyConcepts: ["Arena Allocator", "std::pmr", "Memory Order", "Ring Buffer"],
        chapters: [
          { id: "c1", title: "Anatomy of malloc/jemalloc Overhead", startSeconds: 0 },
          { id: "c2", title: "Linear & Slab Allocators with std::pmr", startSeconds: 1150 },
          { id: "c3", title: "Acquire-Release Semantics & Lock-Free Queues", startSeconds: 2450 },
        ],
      },
    ],
  },
  {
    id: "os-architecture-algorithms",
    trackId: "systems-dsa",
    title: "OS Kernel Architecture, Virtual Memory & Core Algorithms",
    instructor: "MIT / Systems Core",
    level: "Advanced",
    prerequisites: ["C++ Memory Model", "Discrete Math"],
    description:
      "Connect algorithmic complexity with hardware reality: page tables, syscalls, io_uring, shortest-path/flow graphs, and amortized analysis.",
    outcomes: [
      "Trace virtual-to-physical address translation through 4-level page tables",
      "Implement asynchronous I/O loops with epoll and io_uring concepts",
      "Select optimal graph, heap, and dynamic programming structures",
    ],
    totalHours: 3.2,
    lectures: [
      {
        id: "sys-201",
        courseId: "os-architecture-algorithms",
        index: 1,
        title: "Virtual Memory, Page Tables, TLB & Syscall Traps",
        summary:
          "Kernel vs user space transitions, MMU page walks, copy-on-write fork(), mmap zero-copy files, and TLB shootdowns.",
        youtubeId: "59r4yrWTpcw",
        durationSeconds: 3180,
        estimatedSizeMb: 222,
        keyConcepts: ["4-Level Paging", "TLB Misses", "Copy-on-Write", "mmap"],
        chapters: [
          { id: "c1", title: "Privilege Rings & Trap Frames", startSeconds: 0 },
          { id: "c2", title: "Page Table Walk & Huge Pages", startSeconds: 1020 },
          { id: "c3", title: "Page Faults & Copy-on-Write Semantics", startSeconds: 2140 },
        ],
      },
      {
        id: "sys-202",
        courseId: "os-architecture-algorithms",
        index: 2,
        title: "Graph Algorithms, Priority Queues & Amortized Complexity",
        summary:
          "Dijkstra with binary/Fibonacci heaps, Bellman-Ford, topological DAG scheduling, union-find with path compression, and DP optimization.",
        youtubeId: "09_LlHjoEiY",
        durationSeconds: 3480,
        estimatedSizeMb: 244,
        keyConcepts: ["Dijkstra", "Union-Find", "Topological Sort", "Amortized O(1)"],
        chapters: [
          { id: "c1", title: "Graph Representations: Adjacency List vs CSR", startSeconds: 0 },
          { id: "c2", title: "Shortest Paths & Negative Cycle Detection", startSeconds: 1240 },
          { id: "c3", title: "Disjoint Set Union & Dynamic Programming", startSeconds: 2400 },
        ],
      },
    ],
  },
];

export const MILESTONE_BADGES: MilestoneBadge[] = [
  {
    id: "junior-architect",
    title: "Junior Architect",
    subtitle: "Complete Web Development and Core Programming lessons",
    trackIds: ["fullstack-web", "systems-dsa"],
    requiredLectures: 3,
    requiredHours: 1.5,
    accentHex: "#00E5FF",
  },
  {
    id: "autonomous-agent-builder",
    title: "Autonomous Agent Builder",
    subtitle: "Finish AI & Intelligent Systems lessons on LLMs and agents",
    trackIds: ["artificial-intelligence"],
    requiredLectures: 3,
    requiredHours: 1.5,
    accentHex: "#6366F1",
  },
  {
    id: "embodied-ai-specialist",
    title: "Embodied AI Specialist",
    subtitle: "Complete Robotics & Hardware AI lessons on ROS 2 and vision",
    trackIds: ["embodied-ai"],
    requiredLectures: 3,
    requiredHours: 1.5,
    accentHex: "#22D3EE",
  },
];

export function getCourseById(courseId: string): Course | undefined {
  return COURSES.find((c) => c.id === courseId);
}

export function getCourseWatchHref(course: Pick<Course, "id" | "isCustom">, lectureId?: string): string {
  if (course.isCustom) {
    const params = new URLSearchParams({ course: course.id });
    if (lectureId) params.set("lecture", lectureId);
    return `/watch/custom?${params.toString()}`;
  }
  return lectureId ? `/watch/${course.id}?lecture=${encodeURIComponent(lectureId)}` : `/watch/${course.id}`;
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
