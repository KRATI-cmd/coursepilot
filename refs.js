/* References: live Google search links + curated "common interview questions" per day.
   The curated lists were gathered from public prep guides / course notes. They are paraphrased
   practice prompts, NOT authoritative answers: always cross-check with a textbook or official docs. */
const gUrl = q => "https://www.google.com/search?q=" + encodeURIComponent(q);
function gLink(q, label = "🔎 Google it", cls = "btn sm ghost") {
  return `<a class="${cls} gsearch" href="${gUrl(q)}" target="_blank" rel="noopener noreferrer" title="Opens Google in a new tab">${label}</a>`;
}
const gConcept = (c, t) => `${c.title} ${t} interview questions`;

const REFS = {
  os: {
    1: { q: ["What state is saved and restored in a context switch, and where is it stored?", "Why is a thread switch cheaper than a process switch?", "What do threads of one process share, and what is private to each?", "What happens on a system call, and why is it costlier than a function call?"],
      s: [["GoLinuxCloud: OS interview questions", "https://www.golinuxcloud.com/operating-system-interview-questions/"], ["Masai: OS interview questions", "https://www.masaischool.com/resources/os-interview-questions"], ["UW CSE451: Processes & threads (PDF)", "https://courses.cs.washington.edu/courses/cse451/03sp/sections/Processes-Threads.pdf"], ["TutorialsPoint: thread vs process context switch", "https://www.tutorialspoint.com/difference-between-thread-context-switch-and-process-context-switch"]] },
    2: { q: ["What is the convoy effect and which algorithm suffers from it?", "Why can SJF starve long jobs, and how does aging fix it?", "How do you pick the Round Robin time quantum (too small vs too large)?", "How does a multilevel feedback queue approximate SJF without knowing burst time?", "Preemptive vs non-preemptive: when is each acceptable?"],
      s: [["Cambridge: Scheduling algorithms (PDF)", "https://www.cl.cam.ac.uk/teaching/2223/OpSystems/materials/05-SchedulingAlgorithms.pdf"], ["Cornell CS4410: Scheduling slides (PDF)", "https://www.cs.cornell.edu/courses/cs4410/2025sp/schedule/slides/04-scheduling.pdf"], ["IIT Kanpur: Scheduling policies (PDF)", "https://cse.iitk.ac.in/users/deba/cs330/resources/sched-policy.pdf"]] },
    3: { q: ["Mutex vs semaphore: what is the difference (think ownership)?", "Show a race condition on a shared counter and fix it.", "Solve producer-consumer with semaphores: which ones and what initial values?", "Why does a spinlock make sense on multicore but not on a single core?"],
      s: [["Naukri: OS interview questions", "https://www.naukri.com/blog/operating-system-interview-questions/"], ["IGMGuru: OS interview questions", "https://www.igmguru.com/blog/operating-system-interview-questions"], ["LeetCode discuss: Advanced OS interview questions", "https://leetcode.com/discuss/interview-question/3293671/Advanced-Operating-Systems-FAANG-Interview-Questions-2023/"]] },
    4: { q: ["List the four Coffman conditions. Why are they necessary but not sufficient?", "Deadlock prevention vs avoidance vs detection: give one example of each.", "How does the Banker's algorithm decide a state is safe?", "How can lock ordering remove a deadlock in your own code?"],
      s: [["UMD CMSC412: Practice problems (PDF)", "https://www.cs.umd.edu/class/fall2019/cmsc412/Practice%20Problems%20Exam%201.pdf"], ["Naukri: OS interview questions", "https://www.naukri.com/blog/operating-system-interview-questions/"]] },
    5: { q: ["How is a virtual address translated, step by step, with a TLB?", "What happens on a page fault, from trap to restart?", "TLB vs page table: what does each store and why have both?", "Why use multi-level page tables?"],
      s: [["Cambridge: Paging (PDF)", "https://www.cl.cam.ac.uk/teaching/1617/OpSystems/pdf/07-Paging.pdf"], ["IIT Madras CS3500: Page fault notes", "https://cse.iitm.ac.in/~prashla/cs3500/14pagefault.html"], ["LeetCode discuss: Top OS interview questions", "https://leetcode.com/discuss/interview-question/operating-system/5873921/Top-17-OS-interview-questions-with-answers"]] },
    6: { q: ["Run FIFO, LRU and Optimal on a reference string. Who faults least?", "What is Belady's anomaly and which algorithm shows it?", "What is thrashing, how do you detect it, and how do you fix it?", "How does the clock (second-chance) algorithm approximate LRU?"],
      s: [["Oscourse: Virtual memory questions (PDF)", "https://oscourse.github.io/tests/virtual_memory_questions.pdf"], ["Cambridge: Paging (PDF)", "https://www.cl.cam.ac.uk/teaching/1617/OpSystems/pdf/07-Paging.pdf"], ["LeetCode discuss: Top OS interview questions", "https://leetcode.com/discuss/interview-question/operating-system/5873921/Top-17-OS-interview-questions-with-answers"]] },
    7: { q: ["What is an inode and what does it (not) contain?", "Contiguous vs linked vs indexed allocation: tradeoffs?", "What problem does journaling solve?", "Hard link vs symbolic link?"],
      s: [["GoLinuxCloud: OS interview questions", "https://www.golinuxcloud.com/operating-system-interview-questions/"], ["IGMGuru: OS interview questions", "https://www.igmguru.com/blog/operating-system-interview-questions"]] }
  },
  sd: {
    3: { q: ["Explain CAP with a concrete example. What do you give up during a partition?", "Strong vs eventual consistency: when is each acceptable?", "Which SOLID principle does a Strategy pattern show off?"],
      s: [["roadmap.sh: System design questions", "https://roadmap.sh/questions/system-design"], ["InterviewBit: System design questions", "https://www.interviewbit.com/system-design-interview-questions/"]] },
    4: { q: ["When does an index hurt (writes, low-cardinality columns)?", "Clustered vs non-clustered index, B-tree vs hash?", "ACID vs BASE: what does each guarantee?", "SQL vs NoSQL: how would you choose, and can you mix them?"],
      s: [["TechInterview: Database design questions", "https://www.techinterview.org/post/3233460394/database-design-interview-questions/"], ["GoLinuxCloud: DBMS interview questions", "https://www.golinuxcloud.com/dbms-interview-questions/"], ["Coddy: SQL vs NoSQL", "https://coddy.tech/interview-questions/dbms/sql-vs-nosql"]] },
    5: { q: ["Replication vs sharding: which problem does each solve?", "How would you choose a shard key and avoid hot shards?", "Why use consistent hashing?", "What happens to reads when a replica lags?"],
      s: [["roadmap.sh: System design questions", "https://roadmap.sh/questions/system-design"], ["InterviewBit: System design questions", "https://www.interviewbit.com/system-design-interview-questions/"], ["Naukri Code360: System design questions", "https://www.naukri.com/code360/library/system-design-interview-questions"]] },
    6: { q: ["Cache-aside vs write-through vs write-back?", "How do you handle invalidation and stampedes?", "LRU vs LFU eviction?"],
      s: [["InterviewBit: System design questions", "https://www.interviewbit.com/system-design-interview-questions/"], ["DesignGurus: Database & caching concepts", "https://designgurus.substack.com/p/every-database-and-caching-concept"]] },
    7: { q: ["At-most-once vs at-least-once vs exactly-once: what does Kafka give by default?", "How do you make a consumer idempotent?", "Why can partitions preserve order but a whole topic cannot?", "Where do exactly-once guarantees stop (external DB)?"],
      s: [["Confluent: Kafka delivery semantics", "https://docs.confluent.io/kafka/design/delivery-semantics.html"], ["GoLinuxCloud: Kafka interview questions", "https://www.golinuxcloud.com/kafka-interview-questions/"], ["MentorCruise: Kafka questions", "https://mentorcruise.com/questions/kafka/"]] },
    8: { q: ["Token bucket vs leaky bucket vs fixed vs sliding window: tradeoffs?", "Why does fixed window allow a 2x burst at boundaries?", "How do you rate limit across many servers (Redis + atomic script)?", "Where should the limiter live: gateway or service?"],
      s: [["DesignGurus: Rate limiting concept", "https://www.designgurus.io/system-design-interview/concepts/rate-limiting"], ["ByteByteGo: Design a rate limiter", "https://bytebytego.com/courses/system-design-interview/design-a-rate-limiter"], ["Exponent: Rate limiter system design", "https://www.tryexponent.com/blog/rate-limiter-system-design"]] },
    9: { q: ["How do you generate short unique keys (counter + base62, hash, pre-generated key service)?", "301 vs 302 redirect: why does it matter?", "How many 7-char base62 codes exist, and is that enough?", "The system is read-heavy: where do you cache?"],
      s: [["TechInterview: URL shortener", "https://www.techinterview.org/post/3233474158/system-design-url-shortener-tinyurl-bitly-base62-encoding-key-generation-analytics-redirection-caching-database/"], ["DesignGurus: URL shortener at high throughput", "https://www.designgurus.io/answers/detail/designing-a-url-shortening-service-with-high-throughput"], ["DEV: System design, URL shortener", "https://dev.to/karanpratapsingh/system-design-url-shortener-10i5"]] },
    10: { q: ["Which pattern fits \"notify many listeners\" and why?", "Factory vs Strategy: how do you tell them apart?", "Singleton: when is it a smell?"],
      s: [["Educative: Frequently asked LLD design patterns", "https://www.educative.io/blog/frequently-asked-design-patterns-in-low-level-design-interviews"]] },
    12: { q: ["Which classes and relationships do you draw for a parking lot?", "Where does a pricing Strategy fit?", "How do you assign the nearest free spot and update availability?", "How do you make entry/exit thread-safe?"],
      s: [["Educative: Design a parking lot", "https://www.educative.io/blog/design-a-parking-lot"], ["TechInterview: LLD parking lot", "https://www.techinterview.org/post/3233463532/low-level-design-parking-lot/"], ["Anudeep: LLD parking lot", "https://anudeepsamaiya.github.io/blog/2023-12-05-lld-parking-lot"], ["Coding Shuttle: Parking lot", "https://www.codingshuttle.com/low-level-system-design-lld-handbook/design-a-parking-lot"]] },
    13: { q: ["How do you stop two users booking the same seat?", "Pessimistic (SELECT FOR UPDATE) vs optimistic (version column): when each?", "How long should a seat hold last, and what happens when it expires?", "How do you lock several seats atomically?", "Which backstop guarantees correctness even if locks fail (unique constraint)?"],
      s: [["Rajat: How BookMyShow prevents double booking", "https://im-rajat.github.io/Notes/Interviews/Interview-Questions/System-Design/html/bookmyshow-seat-booking.html"], ["AlgoMaster: Design movie booking", "https://algomaster.io/learn/system-design-interviews/design-movie-booking-system"], ["Educative: BookMyShow system design", "https://www.educative.io/blog/bookmyshow-system-design"], ["DEV: Reservation without double booking", "https://dev.to/rahul_chaduvula_a406acb5c/how-i-built-a-concurrency-safe-reservation-system-2eea"]] }
  }
};

/* Card shown at the bottom of a day's Learn tab. Works for any course (custom too) via live search. */
function refsCard(c, d) {
  const r = (REFS[c.id] || {})[d.n], base = `${c.title} ${d.title}`;
  const searches = [[`${base} interview questions`, "Interview questions"], [`${base} explained with examples`, "Explained with examples"], [`${base} common mistakes`, "Common mistakes"]];
  return `<div class="card refs noprint"><h3>📚 References & common interview questions</h3>
    <p class="muted small">Pulled from public prep guides for <b>${esc(c.title)}</b>. Practice prompts only, not authoritative answers: confirm with a textbook or official docs.</p>
    ${r ? `<ul class="refq">${r.q.map(q => `<li><span>${esc(q)}</span> ${gLink(`${c.title} ${q}`, "🔎", "gmini")}</li>`).join("")}</ul>
      <div class="refsrc"><small class="muted">Sources</small>${r.s.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`).join("")}</div>`
      : '<p class="muted small">No curated list for this day yet. Use the live searches below.</p>'}
    <div class="row">${searches.map(([q, l]) => gLink(q, "🔎 " + l)).join("")}</div></div>`;
}
