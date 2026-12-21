/* Course registry. Built-ins: System Design (data.js) and Operating Systems (below). Custom courses are imported in the UI. */
const OS_DAYS = [
{ n: 1, phase: "Basics", title: "OS basics, processes & threads", anim: "os_ctx",
  concepts: [
    C("Kernel mode, user mode & system calls", "🏦",
      "A bank: customers (user programs) wait in the lobby. Only staff (the kernel) enter the vault. To withdraw money you ask a teller, which is a system call.",
      "The CPU has a mode bit. User code cannot touch hardware or other processes' memory. A system call (read, fork, write) triggers a trap into kernel mode, the kernel validates and does the work, then returns to user mode.",
      "Protection and stability cost a mode switch on every call. That is why libraries batch I/O (buffering).",
      "Why can't a user program write directly to the disk?"),
    C("Process vs thread", "🍳",
      "A process is a restaurant with its own kitchen and rules. Threads are cooks inside that kitchen: they share ingredients (memory) but each follows their own recipe step (stack).",
      "A process has its own address space and PCB. Threads of one process share code, heap, globals and open files but each has its own stack and registers.",
      "Threads are cheap to create and switch and share data easily, but shared memory brings races. Processes are isolated and safer, but IPC is heavier.",
      "What do two threads of the same process share, and what do they not?"),
    C("Process states & context switch", "🤹",
      "A chef juggling dishes notes where each one stopped, so he can resume it later after serving another.",
      "States: new → ready → running → waiting (blocked on I/O) → ready → terminated. A context switch saves the running process's registers and program counter into its PCB and loads the next process's.",
      "Switching is pure overhead (and flushes caches/TLB), so too-frequent switching hurts throughput.",
      "What is stored in a PCB?")
  ],
  quiz: [
    Q("Which is NOT shared among threads of the same process?", ["Heap", "Global variables", "Stack", "Open files"], 2, "Each thread has its own stack and registers."),
    Q("A system call switches the CPU from…", ["Kernel mode to user mode only", "User mode to kernel mode (via a trap)", "Disk to RAM", "Thread to process"], 1, "The trap enters kernel mode, and returning goes back to user mode."),
    Q("A process in the WAITING state is waiting for…", ["The CPU", "An event such as I/O completion", "Memory to be freed", "Its parent to exit"], 1, "Waiting means blocked on an event. Waiting for the CPU is the READY state."),
    Q("During a context switch the CPU state is saved in…", ["The page table", "The PCB", "The TLB", "The file table"], 1, "The Process Control Block holds the saved registers and PC.")
  ] },
{ n: 2, phase: "CPU", title: "CPU scheduling", anim: "os_rr",
  concepts: [
    C("FCFS and SJF", "🛒",
      "FCFS is a supermarket queue: one person with a full trolley blocks everyone behind them (convoy effect). SJF is the express lane: shortest job first.",
      "FCFS runs in arrival order, non-preemptive. SJF picks the shortest next CPU burst and gives the minimum average waiting time, but burst length must be predicted and long jobs can starve.",
      "FCFS is simple but can have a poor average wait. SJF is optimal on average but unfair to long jobs.",
      "Why can't a real OS implement perfect SJF?"),
    C("Round Robin", "🎠",
      "Every kid gets a 2-minute turn on the swing, then goes to the back of the line.",
      "Each process runs for at most a time quantum q, then is preempted and put at the back of the ready queue. Great response time.",
      "Large q degrades into FCFS. Tiny q wastes time on context switches. Average turnaround is usually higher than SJF.",
      "How do you choose a quantum?"),
    C("Priority, starvation & aging", "🎫",
      "A VIP lane keeps serving VIPs, so a regular customer might wait forever. Aging slowly upgrades the ticket of anyone who waits.",
      "Highest priority runs first (preemptive or not). Low-priority processes can starve. Aging raises priority with waiting time.",
      "Priorities express importance but need aging or other safeguards. Priority inversion is a related hazard.",
      "How does aging prevent starvation?"),
    C("Scheduling metrics", "📏",
      "Like timing a delivery: the time from order to doorstep is turnaround; the time spent sitting not cooking is waiting.",
      "Turnaround = completion − arrival. Waiting = turnaround − burst. Response = first run − arrival. CPU utilisation and throughput are system-level metrics.",
      "Optimising one metric often hurts another (throughput vs response time).",
      "Compute average waiting time for bursts 5, 3, 1 arriving together under FCFS.")
  ],
  quiz: [
    Q("The convoy effect occurs in…", ["Round Robin", "FCFS", "SJF", "Multilevel feedback queue"], 1, "Short jobs queue behind one long job."),
    Q("Which gives minimum average waiting time when burst times are known?", ["FCFS", "SJF", "Round Robin", "Random"], 1, "SJF is provably optimal for average waiting time."),
    Q("Round Robin with a very large time quantum behaves like…", ["SJF", "FCFS", "Priority", "LIFO"], 1, "Each process finishes within its first quantum."),
    Q("Aging is used to prevent…", ["Deadlock", "Starvation", "Thrashing", "Race conditions"], 1, "Waiting time gradually raises a process's priority."),
    Q("Bursts 5, 3, 1 arrive together in that order. FCFS average waiting time is…", ["2.00", "4.33", "6.00", "3.00"], 1, "Waits are 0, 5 and 8, so the sum is 13, and 13/3 ≈ 4.33.")
  ] },
{ n: 3, phase: "Concurrency", title: "Synchronization", anim: "os_race",
  concepts: [
    C("Race condition", "🏧",
      "Two people withdraw ₹500 from the same account at the same instant. Both see ₹1000, both write back ₹500, and the bank loses ₹500.",
      "counter++ is really load → add → store. If two threads interleave those steps, one update is lost. The result depends on timing.",
      "Races are hard to reproduce, so prevent them by design: locks, atomics, or immutable data.",
      "Show an interleaving of two threads doing counter++ that ends at 1."),
    C("Critical section & mutex", "🚻",
      "A single-stall washroom with a key. You take the key, do your business, and return it. Everyone else waits.",
      "A critical section is code touching shared data. A solution needs mutual exclusion, progress and bounded waiting. A mutex gives lock()/unlock().",
      "Locks serialise work (contention) and misuse causes deadlock. Keep critical sections short.",
      "Mutex vs spinlock: when is each better?"),
    C("Semaphores & producer-consumer", "🅿️",
      "A parking lot with a counter at the gate: the barrier opens only if spaces remain.",
      "A semaphore is an integer with atomic wait (P) and signal (V). Binary ≈ mutex, counting allows N at once. Producer-consumer uses empty, full and mutex semaphores.",
      "Semaphores are powerful but easy to misorder, which causes deadlock. Higher-level monitors or condition variables are safer.",
      "In producer-consumer, what does the producer do when the buffer is full?")
  ],
  quiz: [
    Q("A race condition means…", ["A very fast program", "The result depends on the interleaving of unsynchronised accesses to shared data", "Two programs use two CPUs", "A deadlock"], 1, "Timing decides the outcome, which is the bug."),
    Q("A counting semaphore initialised to 3 allows…", ["Exactly 1 thread", "Up to 3 threads inside at once", "3 locks in a row", "Unlimited threads"], 1, "Each wait() decrements and a 4th caller blocks."),
    Q("Which is NOT a requirement of a critical section solution?", ["Mutual exclusion", "Progress", "Bounded waiting", "Busy waiting"], 3, "Busy waiting is an implementation detail, not a requirement."),
    Q("Producer-consumer: if the buffer is full the producer…", ["Overwrites the oldest item", "Blocks until a consumer frees a slot", "Crashes", "Deletes the buffer"], 1, "It waits on the 'empty slots' semaphore.")
  ] },
{ n: 4, phase: "Concurrency", title: "Deadlock", anim: "os_deadlock",
  concepts: [
    C("The four Coffman conditions", "🚦",
      "Four cars meet at a crossing, each blocking the one to its right and none willing to back up.",
      "Deadlock needs ALL of: mutual exclusion, hold and wait, no preemption, circular wait. Break any one and deadlock cannot occur.",
      "Each condition removed has a cost, so choose which one is cheapest to give up.",
      "Which condition does 'always lock A before B' break?"),
    C("Prevention vs avoidance", "🗺️",
      "Prevention is a rule like 'always take the left fork first'. Avoidance is a cautious host who seats guests only if everyone can still finish eating.",
      "Prevention breaks a condition (global lock ordering kills circular wait). Avoidance (Banker's algorithm) grants a request only if the system stays in a safe state.",
      "Avoidance needs advance knowledge of maximum needs, so it is rarely used in general-purpose OSes.",
      "What is a safe state?"),
    C("Detection & recovery", "🚑",
      "Notice the traffic jam, then tow a car away to free the road.",
      "Build a resource-allocation / wait-for graph and look for cycles. Recover by killing a process or preempting resources.",
      "Detection costs CPU and recovery loses work. Many systems just ignore deadlock (the ostrich approach) and rely on timeouts.",
      "Is a cycle in a resource graph always a deadlock?")
  ],
  quiz: [
    Q("Which is NOT a Coffman condition?", ["Mutual exclusion", "Hold and wait", "Circular wait", "Starvation"], 3, "Starvation is a different problem."),
    Q("A global ordering of locks prevents…", ["Race conditions", "Circular wait", "Mutual exclusion", "Preemption"], 1, "Everyone acquires in the same order, so no cycle forms."),
    Q("Banker's algorithm is a technique for…", ["Deadlock avoidance", "Deadlock detection only", "Scheduling", "Paging"], 0, "It checks safe states before granting."),
    Q("With single-instance resources, a cycle in the resource-allocation graph means…", ["Possible starvation", "Deadlock", "A safe state", "Nothing"], 1, "For single-instance resources, a cycle is necessary and sufficient for deadlock.")
  ] },
{ n: 5, phase: "Memory", title: "Memory management & paging", anim: "os_paging",
  concepts: [
    C("Paging", "🗄️",
      "A book split into chapters stored in numbered drawers. An index card (the page table) says which drawer holds which chapter.",
      "Logical memory is split into fixed pages and physical memory into equal frames. An address = page number + offset. The page table maps page → frame.",
      "No external fragmentation, but internal fragmentation in the last page and a page table that costs memory.",
      "With 4 KB pages, which page is address 10000 in?"),
    C("Virtual memory & page faults", "🧰",
      "Your desk (RAM) holds the papers you use now. The rest sits in the filing cabinet (disk) and is fetched when needed.",
      "Pages load on demand. If a referenced page is not in RAM, the CPU raises a page fault. The OS loads the page from disk, updates the page table and restarts the instruction.",
      "Lets programs exceed physical RAM, but each fault costs milliseconds. Too many faults is thrashing.",
      "Walk through what happens on a page fault."),
    C("TLB", "📌",
      "Sticky notes of recent lookups so you don't open the index every time.",
      "The TLB caches recent page → frame translations. A hit skips the page-table walk. Effective access time = hit×t_mem + miss×(2×t_mem).",
      "Small and fast, but flushed on a context switch unless entries are tagged with an address-space ID.",
      "Why does a context switch hurt TLB performance?"),
    C("Fragmentation", "🧩",
      "Parking spaces: tiny gaps between cars add up to space for a car but no single gap fits one.",
      "External: free memory is scattered in small holes (contiguous allocation, segmentation). Internal: allocated block larger than needed (paging).",
      "Compaction fixes external fragmentation but is expensive. Paging trades it for small internal waste.",
      "Which kind does paging eliminate?")
  ],
  quiz: [
    Q("Paging eliminates…", ["Internal fragmentation", "External fragmentation", "Page faults", "The TLB"], 1, "Fixed-size frames mean any free frame fits any page."),
    Q("A page fault happens when…", ["The page is not in physical memory", "The disk is full", "The CPU overheats", "The TLB is full"], 0, "The OS must bring it from disk."),
    Q("The TLB caches…", ["File blocks", "Recent page-table translations", "CPU registers", "Process priorities"], 1, "It speeds up address translation."),
    Q("With 4 KB pages, logical address 10000 is in page…", ["1", "2", "3", "10"], 1, "10000 / 4096 = 2 remainder 1808, so page 2, offset 1808.")
  ] },
{ n: 6, phase: "Memory", title: "Page replacement & thrashing", anim: "os_pagerepl",
  concepts: [
    C("FIFO, Optimal & LRU", "🧹",
      "A full desk. FIFO removes the oldest paper. Optimal removes the paper you will not need for the longest time (needs a crystal ball). LRU removes the one untouched the longest, using the past as a guide.",
      "FIFO evicts the page that has been in memory longest. Optimal evicts the page used farthest in the future (a benchmark). LRU evicts the least recently used page; real systems approximate it with a reference bit (clock algorithm).",
      "LRU performs well but exact tracking is costly, so approximations are used.",
      "Simulate FIFO and LRU on 7,0,1,2,0,3,0,4 with 3 frames."),
    C("Belady's anomaly", "🙃",
      "Counter-intuitively, giving a FIFO cache more space can make it miss more.",
      "For FIFO, increasing the number of frames can increase page faults on some reference strings. LRU and Optimal are stack algorithms and never show it.",
      "A reason FIFO is rarely used alone.",
      "Which algorithm families are immune to Belady's anomaly?"),
    C("Thrashing & working set", "🌀",
      "Juggling too many projects: you spend all day swapping papers and finish nothing.",
      "When processes lack enough frames, they fault constantly, CPU utilisation falls, and the OS may admit even more processes, which makes it worse. The working-set model keeps each process's recent pages resident.",
      "Fix with fewer processes (swap out), more RAM, or page-fault-frequency control.",
      "How can you detect thrashing?")
  ],
  quiz: [
    Q("The Optimal replacement algorithm evicts…", ["The oldest page", "The page not needed for the longest time in the future", "A random page", "The most recently used page"], 1, "It is the theoretical best and is used as a benchmark."),
    Q("Belady's anomaly means…", ["More frames can cause more page faults (FIFO)", "LRU is slow", "Pages are lost", "TLB misses rise"], 0, "It is a FIFO effect."),
    Q("Thrashing is when…", ["The CPU is too hot", "The system spends more time paging than executing", "The disk is full", "Threads deadlock"], 1, "Constant page faults dominate."),
    Q("Reference string 7,0,1,2,0,3,0,4 with 3 frames: FIFO page faults?", ["5", "6", "7", "8"], 2, "Faults on 7,0,1,2,3,0,4, while the second 0 is a hit. Total 7. LRU gets 6.")
  ] },
{ n: 7, phase: "Storage", title: "File systems & I/O", anim: "os_fs",
  concepts: [
    C("Inodes & directories", "🗃️",
      "A library catalog: the card (inode) lists size, owner and shelf locations. The directory is just a list mapping a title to a card number.",
      "An inode stores metadata and block pointers, not the file name. A directory maps name → inode number. A hard link is another name for the same inode. A symlink is a file containing a path.",
      "Indirect pointers support large files, but access to far blocks needs extra reads.",
      "Where is the file name stored?"),
    C("Journaling", "📓",
      "Write your furniture-moving plan in a notebook first. If you are interrupted, the notebook tells you how to finish or undo.",
      "Before changing the file system, write the intended change to a journal, commit it, then apply it. After a crash, replay or discard the journal instead of scanning the whole disk.",
      "Writing twice costs performance. Many systems journal only metadata.",
      "What problem does fsck solve that journaling avoids?"),
    C("Disk scheduling, interrupts & DMA", "🛗",
      "SCAN is the elevator that sweeps up then down serving requests on the way. DMA is a courier who delivers the parcel to your shelf without you carrying each item.",
      "HDD schedulers (SSTF, SCAN, C-SCAN) reduce seek time. Devices signal via interrupts instead of polling, and DMA lets them move data to memory without the CPU copying each byte.",
      "SSDs have no seek, so scheduling matters less. SSTF can starve far requests.",
      "Why is polling wasteful for slow devices?")
  ],
  quiz: [
    Q("The file name is stored in…", ["The inode", "The directory entry", "The data block", "The superblock only"], 1, "Directories map names to inode numbers."),
    Q("Journaling helps with…", ["Faster reads", "File-system consistency after a crash", "Compression", "Encryption"], 1, "The journal lets recovery replay or discard in-flight changes."),
    Q("The SCAN disk scheduling algorithm is also known as…", ["Elevator algorithm", "FIFO", "Round robin", "Banker's algorithm"], 0, "The head sweeps in one direction, serving requests, then reverses."),
    Q("DMA lets a device…", ["Transfer data to memory without the CPU copying each byte", "Replace the OS", "Skip interrupts forever", "Run user code"], 0, "The CPU only sets up the transfer and gets an interrupt when it ends.")
  ] }
];

const OS_PATHS = [
  { id: "full", title: "Full OS course", icon: "🧭", days: [1, 2, 3, 4, 5, 6, 7], desc: "Processes → scheduling → concurrency → memory → storage." },
  { id: "cpu", title: "Processes & CPU", icon: "⚙️", days: [1, 2], desc: "Processes, threads, scheduling." },
  { id: "conc", title: "Concurrency", icon: "🔀", days: [3, 4], desc: "Races, locks, semaphores, deadlock." },
  { id: "mem", title: "Memory & storage", icon: "💾", days: [5, 6, 7], desc: "Paging, replacement, file systems." }
];

const COURSES = [
  { id: "sd", title: "System Design", icon: "🏗️", desc: "HLD + LLD from scratch: scaling, caching, queues, patterns, real problems.", level: "SDE-1 to SDE-2", paths: PATHS, days: DAYS },
  { id: "os", title: "Operating Systems", icon: "🖥️", desc: "Processes, scheduling, synchronization, deadlock, memory and file systems.", level: "Core CS", paths: OS_PATHS, days: OS_DAYS }
];

/* ----- custom (imported) courses ----- */
const COURSE_PROMPT = topic => `Create a study course on "${topic}" for interview/exam preparation. Reply with ONLY valid JSON (no markdown fences) in exactly this shape:
{
 "id": "short-lowercase-id",
 "title": "Course title",
 "icon": "one emoji",
 "desc": "one-line description",
 "level": "e.g. Beginner",
 "days": [
  {
   "n": 1,
   "phase": "Group name",
   "title": "Day topic",
   "concepts": [
     { "t": "Concept name", "icon": "emoji",
       "real": "a real-life analogy in 1-2 sentences",
       "how": "how it works technically, 2-3 sentences",
       "trade": "tradeoffs / pitfalls",
       "ask": "one interview-style check question" }
   ],
   "quiz": [
     { "q": "question", "opts": ["A","B","C","D"], "a": 0, "why": "explanation" }
   ],
   "flow": {
     "nodes": [ { "id": "a", "l": "Label", "e": "emoji", "x": 10, "y": 50 } ],
     "edges": [ ["a","b"] ],
     "steps": [ { "say": "caption", "send": [ ["a","b","message label"] ], "flash": ["b"] } ]
   }
  }
 ]
}
Rules: 7 days, 3 concepts per day, 4 quiz questions per day (answer index "a" is 0-3; vary it), every concept needs a real-life analogy, "flow" is a small animation (3-6 nodes with x,y in 0-100 percent, 4-8 steps) that visualises that day's main idea, and node ids used in edges and steps must exist.`;

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);

/* Turn a simple {nodes:[{id,l,e}], steps:[{say,send:[[from,to,label]]}]} into a full animation spec (auto layout + edges). */
function normFlow(f) {
  if (!f || !Array.isArray(f.nodes)) return null;
  const base = f.nodes.filter(n => n && n.id && String(n.l || "").trim()).map(n => ({ id: String(n.id), l: String(n.l), e: n.e || "🔷", x: n.x, y: n.y }));
  const k = base.length; if (!k) return null;
  const nodes = base.map((n, i) => ({ ...n, x: n.x != null ? n.x : (k === 1 ? 50 : 10 + i * (80 / (k - 1))), y: n.y != null ? n.y : (k === 1 ? 50 : (i % 2 ? 72 : 28)) }));
  const ok = id => nodes.some(n => n.id === id);
  const steps = (f.steps || []).map(s => ({ say: String(s.say || ""),
    send: (s.send || []).filter(p => p && ok(p[0]) && ok(p[1]) && p[0] !== p[1]).map(p => [p[0], p[1], String(p[2] || "")]),
    flash: (s.flash || []).filter(ok) })).filter(s => s.say || s.send.length || s.flash.length);
  if (!steps.length) return null;
  const edges = (f.edges || []).filter(e => ok(e[0]) && ok(e[1])), seen = new Set(edges.map(e => e[0] + ">" + e[1]));
  steps.forEach(s => s.send.forEach(p => { if (!seen.has(p[0] + ">" + p[1]) && !seen.has(p[1] + ">" + p[0])) { seen.add(p[0] + ">" + p[1]); edges.push([p[0], p[1]]); } }));
  return { nodes, edges, steps };
}

/* strict = imported JSON (throws with a message). lenient = builder drafts (skips incomplete items). */
function normalizeCourse(raw, lenient) {
  if (!raw || typeof raw !== "object") throw "Not a JSON object";
  if (!String(raw.title || "").trim()) throw "Missing title";
  if (!Array.isArray(raw.days) || !raw.days.length) throw "Missing days[]";
  const days = [], origToNew = {};
  raw.days.forEach((d, i) => {
    const label = `Day ${i + 1}`;
    const concepts = (d.concepts || []).filter(c => c && String(c.t || "").trim() && (!lenient || ["real", "how", "trade", "ask"].some(k => String(c[k] || "").trim())))
      .map(c => ({ t: String(c.t), icon: c.icon || "💡", real: String(c.real || ""), how: String(c.how || ""), trade: String(c.trade || ""), ask: String(c.ask || "") }));
    if (!concepts.length) { if (lenient) return; throw `${label}: needs concepts[]`; }
    const quiz = [];
    (d.quiz || []).forEach((q, k) => {
      if (lenient) {
        const opts = []; let a = -1;
        (q.opts || []).forEach((o, j) => { if (String(o || "").trim()) { if (j === +q.a) a = opts.length; opts.push(String(o)); } });
        if (String(q.q || "").trim() && opts.length >= 2 && a >= 0) quiz.push({ q: String(q.q), opts, a, why: String(q.why || "") });
        return;
      }
      if (!Array.isArray(q.opts) || q.opts.length < 2 || !(q.a >= 0 && q.a < q.opts.length)) throw `${label} quiz ${k + 1}: bad opts / answer index`;
      quiz.push({ q: String(q.q), opts: q.opts.map(String), a: +q.a, why: String(q.why || "") });
    });
    origToNew[i + 1] = days.length + 1;
    days.push({ n: days.length + 1, phase: String(d.phase || "").trim() || "Course", title: String(d.title || "").trim() || label, concepts, quiz, flow: normFlow(d.flow) });
  });
  if (!days.length) throw "No complete days yet";
  let paths = Array.isArray(raw.paths) ? raw.paths.map(p => ({ id: String(p.id || slug(p.title)), title: String(p.title || "Path"), icon: p.icon || "🧭", desc: p.desc || "",
    days: (p.days || []).map(n => origToNew[n]).filter(Boolean) })).filter(p => p.days.length) : [];
  paths = [{ id: "full", title: "Full course", icon: "🧭", desc: "All days in order.", days: days.map(d => d.n) }].concat(paths.filter(p => p.id !== "full"));
  return { id: "u-" + slug(raw.id || raw.title), title: String(raw.title), icon: raw.icon || "📘", desc: String(raw.desc || ""), level: String(raw.level || "Custom"), paths, days, custom: true };
}

function allCourses() {
  const mine = [];
  (S.customCourses || []).forEach(raw => { try { mine.push(normalizeCourse(raw, !!raw.builder)); } catch (e) { /* draft or invalid: hidden from library, still editable */ } });
  const all = COURSES.concat(mine);
  all.forEach(c => c.days.forEach(d => { d.cid = c.id; }));
  return all;
}
