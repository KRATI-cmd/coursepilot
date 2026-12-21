/* PrepPulse content. Add a new day/path by editing this file only. */
const C = (t, icon, real, how, trade, ask) => ({ t, icon, real, how, trade, ask });
const Q = (q, opts, a, why) => ({ q, opts, a, why });

const PATHS = [
  { id: "full", title: "Full 14-day plan", icon: "🧭", days: [1,2,3,4,5,6,7,8,9,10,11,12,13,14], desc: "Foundations → HLD → LLD → mock. The complete route." },
  { id: "foundations", title: "Foundations only", icon: "🧱", days: [1,2,3], desc: "Estimation, networking, SOLID and CAP." },
  { id: "hld", title: "HLD only", icon: "🏗️", days: [4,5,6,7,8,9], desc: "Databases, scaling, caching, queues, reliability, end-to-end designs." },
  { id: "lld", title: "LLD only", icon: "🧩", days: [10,11,12,13], desc: "Design patterns, parking lot, BookMyShow." },
  { id: "mock", title: "Mock & revise", icon: "🎯", days: [14], desc: "Interview framework and timed self-review." }
];
const COMING_SOON = [
  { title: "DSA", icon: "🌲" }, { title: "Backend", icon: "⚙️" }, { title: "AI / ML", icon: "🤖" }
];

const DAYS = [
/* ---------- DAY 1 ---------- */
{ n: 1, phase: "Foundations", title: "Requirements & estimation", anim: "estimation",
  concepts: [
    C("Functional vs non-functional requirements", "🍽️",
      "In a restaurant, the menu is what you can order (functional). How fast it arrives, how clean it is, and whether it stays open on a busy night are the non-functional parts.",
      "Functional = features: post a photo, follow a user. Non-functional = qualities: latency, availability, durability, consistency, scalability. Always ask about both before drawing boxes.",
      "Every non-functional goal costs something. 99.99% availability needs replicas and failover (money + complexity). Strong consistency costs latency.",
      "Interviewer says 'design Instagram'. What 3 questions do you ask first? (Scale, read/write ratio, latency target.)"),
    C("Back-of-envelope estimation (QPS, storage)", "🎟️",
      "A cinema owner estimates tickets per day to decide how many counters to open, long before building anything.",
      "QPS = daily requests / 86,400. Peak ≈ 2–3× average. Storage = records/day × size × retention. Round aggressively: the goal is the order of magnitude.",
      "Too precise wastes time; too rough misses 10× errors. State assumptions out loud so the interviewer can correct them.",
      "10M DAU × 10 requests/day: what is avg QPS and peak QPS?"),
    C("Latency vs throughput", "🛣️",
      "A highway: latency is how long one car takes to travel; throughput is how many cars pass per hour. Adding lanes raises throughput, not one car's speed.",
      "Latency = time per request (ms, quote p50/p95/p99). Throughput = requests per second. They interact: a saturated system sees latency spike.",
      "Batching improves throughput but hurts latency. Caching improves both. Always say which one you are optimizing.",
      "Why do we look at p99 latency instead of the average?")
  ],
  quiz: [
    Q("Which is a NON-functional requirement?", ["Users can follow others", "Feed loads within 200 ms", "Users can delete a post", "Users can upload a photo"], 1, "Response time is a quality attribute. The others are features."),
    Q("10M daily users × 10 requests each. Average QPS is about…", ["~100", "~12,000", "~1,200", "~120,000"], 2, "100M requests / 86,400 s ≈ 1,157 QPS. Peak is usually 2–3× that."),
    Q("Latency measures…", ["Requests handled per second", "Time one request takes", "Storage used", "Number of servers"], 1, "Throughput is requests per second. Latency is time per request."),
    Q("Why estimate before designing?", ["It fixes the tech stack", "To decide if one machine suffices or you need sharding/caching", "Estimates are always exact", "To impress the interviewer"], 1, "Numbers tell you whether a single DB is fine or you need to scale out.")
  ] },
/* ---------- DAY 2 ---------- */
{ n: 2, phase: "Foundations", title: "Networking basics", anim: "netpath",
  concepts: [
    C("DNS", "📒",
      "A phone book: you look up 'Pizza Palace' and get a number. DNS turns shop.com into an IP address.",
      "Browser → resolver → root → TLD → authoritative server returns the IP. Results are cached (TTL) at every step.",
      "Long TTL = fewer lookups but slow failover. Short TTL = quick switching but more DNS load.",
      "How can DNS be used to route users to the nearest region?"),
    C("CDN", "🏪",
      "A brand opens local branches so you do not fly to the head office for every purchase.",
      "A CDN keeps copies of static files (images, JS, video) on edge servers near users. First request misses, later ones hit the edge.",
      "Stale content if you do not version or purge files. Not useful for highly personalised, uncacheable responses.",
      "What would you put on a CDN for a video platform?"),
    C("Load balancer", "🧑‍🍳",
      "The host at a restaurant who seats guests at different tables so no waiter is overloaded.",
      "Sits in front of servers and spreads requests: round robin, least connections, hash. Runs health checks and removes dead servers.",
      "The LB itself can become a single point of failure, so run it in pairs. L7 LB is smarter (routes by URL) but costs more CPU than L4.",
      "Round robin vs least connections: when is each better?"),
    C("REST vs gRPC vs WebSocket", "✉️",
      "REST is posting letters (request, wait for reply). gRPC is a faster, strictly formatted courier. WebSocket is an open phone line where both sides can talk anytime.",
      "REST: HTTP+JSON, simple, cacheable. gRPC: HTTP/2 + protobuf, fast, great between services. WebSocket: persistent two-way connection for chat, live scores.",
      "WebSockets hold server resources per connection and need sticky handling. gRPC is harder to debug from a browser.",
      "Which would you pick for chat? For service-to-service calls?")
  ],
  quiz: [
    Q("DNS is used to…", ["Encrypt traffic", "Translate domain names to IP addresses", "Balance load between DBs", "Store sessions"], 1, "DNS maps names to IPs."),
    Q("A CDN is best for…", ["Writing to the database", "Static content served close to users", "Running transactions", "Sorting data"], 1, "Static files are cacheable and benefit from edge proximity."),
    Q("Best fit for real-time chat pushes from the server?", ["REST polling", "WebSocket", "FTP", "DNS"], 1, "WebSocket keeps a persistent two-way connection."),
    Q("Round-robin load balancing…", ["Always picks the least loaded server", "Sends each new request to the next server in rotation", "Hashes the user ID", "Sends everything to one server"], 1, "Simple rotation. It ignores current load.")
  ] },
/* ---------- DAY 3 ---------- */
{ n: 3, phase: "Foundations", title: "SOLID, CAP & consistency", anim: "cap",
  concepts: [
    C("SOLID (start with S and O)", "👨‍🍳",
      "In a kitchen, the chef cooks and the waiter serves. If one person did both, any change to the menu would disturb service (Single Responsibility).",
      "S: one reason to change. O: open for extension, closed for modification (add new behaviour by adding code, not editing old code). L, I, D complete the set.",
      "Over-applying SOLID creates many tiny classes. Apply it where change is likely.",
      "Refactor a class that both calculates a bill and prints it."),
    C("CAP theorem", "🏦",
      "Two bank branches share a ledger by phone. The line is cut. Either a branch refuses to serve (stays correct, loses availability) or keeps serving with possibly outdated data (stays available, loses consistency).",
      "During a network Partition you must choose Consistency (every read sees the latest write) or Availability (every request gets an answer). Partitions are a fact of life, so the real choice is C vs A.",
      "CP: bank balances, inventory. AP: social feeds, like counts. Many systems let you tune per operation.",
      "Is your payment service CP or AP, and why?"),
    C("Eventual consistency", "💬",
      "WhatsApp 'last seen' may be a few seconds behind on one phone. It catches up on its own.",
      "Replicas may differ briefly but converge if writes stop. Techniques: read repair, anti-entropy, versioning.",
      "Fast and available, but readers may see stale data and you must design the UX for it.",
      "Give a feature where stale data is harmless and one where it is not.")
  ],
  quiz: [
    Q("'S' in SOLID means…", ["Systems", "A class should have one reason to change", "Singleton", "Scalability"], 1, "Single Responsibility Principle."),
    Q("During a network partition you must choose between…", ["Speed and cost", "Consistency and Availability", "Latency and Throughput", "SQL and NoSQL"], 1, "That is the C vs A choice in CAP."),
    Q("Eventual consistency means…", ["Data is never consistent", "Replicas converge if writes stop, but reads can be briefly stale", "Writes are rejected", "Reads are always latest"], 1, "Convergence over time, with possible short-term staleness."),
    Q("Which should prefer consistency (CP)?", ["Like counter", "Bank account balance", "Profile view count", "Trending hashtags"], 1, "Money must not be wrong, even if it means refusing a request.")
  ] },
/* ---------- DAY 4 ---------- */
{ n: 4, phase: "HLD", title: "Databases", anim: "index",
  concepts: [
    C("SQL vs NoSQL", "🗂️",
      "SQL is a strict spreadsheet with linked tabs. NoSQL is a cabinet of flexible folders, each holding what it needs.",
      "SQL: fixed schema, joins, transactions. NoSQL families: key-value, document, wide-column, graph. They trade joins and strict schema for horizontal scale and flexibility.",
      "Pick by access pattern, not fashion. Relational data with transactions → SQL. Huge simple lookups or flexible documents → NoSQL.",
      "Why might you choose Postgres for orders but DynamoDB for sessions?"),
    C("Indexing", "📖",
      "A book's index lets you jump to the page instead of reading every page.",
      "An index (usually a B-tree) is a sorted structure pointing to rows. Lookups go from O(n) scan to O(log n).",
      "Indexes speed reads but slow writes and use storage. Index the columns you filter and sort on, not everything.",
      "A query on an unindexed column is slow on 10M rows. What do you do?"),
    C("ACID transactions", "💸",
      "Moving ₹500 from A to B: both the debit and the credit happen, or neither does.",
      "Atomicity (all or nothing), Consistency (rules hold), Isolation (concurrent txns do not corrupt each other), Durability (committed data survives crashes).",
      "Strong isolation lowers concurrency. Distributed transactions are costly, so designs often avoid them.",
      "What anomaly can occur with a low isolation level?")
  ],
  quiz: [
    Q("An index speeds up reads at the cost of…", ["Slower writes and extra storage", "Data loss", "Fewer columns", "Nothing"], 0, "Every write must also update the index."),
    Q("ACID 'Atomicity' means…", ["Data is encrypted", "A transaction is all-or-nothing", "Data is replicated", "Queries are fast"], 1, "Either every step commits or none does."),
    Q("Best fit for strongly relational data with joins and transactions?", ["Key-value store", "Relational (SQL) database", "Graph cache", "Message queue"], 1, "Relational databases are built for this."),
    Q("Filtering 10M rows on an unindexed column causes…", ["A hash lookup", "A full table scan", "Automatic sharding", "A cache hit"], 1, "No index means scanning every row.")
  ] },
/* ---------- DAY 5 ---------- */
{ n: 5, phase: "HLD", title: "Scaling data: replication & sharding", anim: "shard",
  concepts: [
    C("Replication", "📑",
      "Photocopies of your notes in three bags: if one bag is lost, you still have the notes, and friends can read from other copies.",
      "A leader takes writes and copies them to followers. Followers serve reads and take over on failure (failover).",
      "Async replication is fast but can lose recent writes on failover and gives stale reads. Sync is safer but slower.",
      "What is replication lag and how does it surface to users?"),
    C("Sharding", "📚",
      "A library splits books into sections A–F, G–M and so on, each in a different room, so no single room overflows.",
      "Split data across machines by a shard key (user_id, region). Each shard holds a subset and handles its own traffic.",
      "Cross-shard queries and joins get hard. A bad key creates hot shards. Resharding is painful.",
      "Why is 'country' a risky shard key?"),
    C("Consistent hashing", "🪑",
      "Guests sit around a round table. When one leaves or arrives, only their neighbours shuffle, not everyone.",
      "Nodes and keys are hashed onto a ring. A key belongs to the next node clockwise. Adding a node moves only about 1/N of the keys. Virtual nodes even out the load.",
      "More complex than hash mod N, but avoids reshuffling almost everything when the cluster changes.",
      "With hash(key) % N, what happens when N goes from 3 to 4?")
  ],
  quiz: [
    Q("Replication mainly gives…", ["Smaller data", "Availability and read scaling", "Faster writes", "Encryption"], 1, "More copies means survival and parallel reads."),
    Q("Sharding means…", ["Copying all data to every node", "Splitting data across machines by a key", "Compressing data", "Deleting old data"], 1, "Each shard holds a subset."),
    Q("Risky shard key for a global app?", ["Hash of user_id", "country (skewed, hot shards)", "Random UUID", "Composite of user_id + time"], 1, "Some countries have far more users, so those shards get overloaded."),
    Q("Consistent hashing advantage?", ["Faster CPU", "Adding a node remaps only ~1/N of keys", "No hashing needed", "Guarantees strong consistency"], 1, "Hash mod N would remap most keys.")
  ] },
/* ---------- DAY 6 ---------- */
{ n: 6, phase: "HLD", title: "Caching", anim: "cache",
  concepts: [
    C("Cache strategies", "📝",
      "A sticky note on your desk for a phone number you use often, so you do not open the big directory every time.",
      "Cache-aside: app checks cache, on a miss reads DB and fills cache. Write-through: write to cache and DB together. Write-back: write to cache, flush to DB later.",
      "Cache-aside is simple but the first read is slow. Write-back is fast but risks losing data on a crash.",
      "Which strategy for a read-heavy product catalog?"),
    C("Eviction (LRU)", "🗑️",
      "A small desk: when full, you throw away the paper you have not touched for the longest time.",
      "Caches have limited memory. LRU evicts least recently used, LFU least frequently used, TTL expires by age.",
      "LRU suits recency patterns. A one-time big scan can flush useful entries, so add admission policies if needed.",
      "Sketch an LRU cache with a hash map and doubly linked list."),
    C("Invalidation", "🏷️",
      "The sticky note says the shop closes at 9, but the shop changed it to 7. Now you are confidently wrong.",
      "Keep cache fresh with TTLs, delete-on-write, or event-based invalidation. Beware races between DB write and cache update.",
      "The classic hard problem: freshness vs hit rate. Short TTL = fresher but more DB load.",
      "How do you prevent a cache stampede on a hot key?")
  ],
  quiz: [
    Q("Cache-aside means…", ["Writes go only to cache", "App checks cache first and loads from DB on a miss", "DB pushes into cache", "Cache has no TTL"], 1, "The application owns the read-through logic."),
    Q("LRU evicts…", ["Largest item", "Least recently used item", "Newest item", "Random item always"], 1, "It removes what has not been used for the longest time."),
    Q("Biggest risk of caching?", ["Slower reads", "Stale data", "Smaller DB", "More latency"], 1, "The cache can disagree with the source of truth."),
    Q("Write-through…", ["Writes to cache and DB together", "Writes only to DB", "Never writes", "Writes to DB later"], 0, "Synchronous write to both keeps them aligned.")
  ] },
/* ---------- DAY 7 ---------- */
{ n: 7, phase: "HLD", title: "Async systems: queues & Kafka", anim: "queue",
  concepts: [
    C("Message queue", "📮",
      "A post box: the sender drops a letter and leaves. The postman collects it when ready. Neither waits for the other.",
      "Producers publish messages, consumers process them at their own pace. The queue absorbs traffic spikes and decouples services.",
      "Adds delay and operational complexity, and ordering/duplicates need thought.",
      "Why send emails through a queue instead of inside the request?"),
    C("Kafka log & offsets", "📓",
      "An append-only diary. Each reader keeps their own bookmark and can re-read old pages.",
      "Kafka stores messages in partitioned logs. Consumers track an offset. Messages in a partition keep order, and consumer groups share partitions.",
      "Ordering is only per partition. Retention costs disk. Rebalancing can briefly pause consumers.",
      "How do you guarantee order for one user's events?"),
    C("Idempotency & retries", "🛗",
      "Pressing the lift button five times still calls one lift. Repeated action, same result.",
      "An operation is idempotent if repeating it has the same effect. Use idempotency keys so retries do not double-charge. Retry with exponential backoff and jitter.",
      "At-least-once delivery means duplicates will happen, so consumers must tolerate them.",
      "How do you make 'charge card' safe to retry?")
  ],
  quiz: [
    Q("A queue helps by…", ["Making code shorter", "Decoupling producer and consumer and absorbing spikes", "Encrypting data", "Removing the DB"], 1, "Producers and consumers run independently."),
    Q("An idempotent operation…", ["Fails twice", "Has the same effect when repeated", "Is always fast", "Cannot be retried"], 1, "That is what makes retries safe."),
    Q("A Kafka consumer tracks its progress using…", ["A token", "An offset", "A checksum", "A shard key"], 1, "The offset is its position in the log."),
    Q("Exponential backoff means…", ["Retry instantly forever", "Wait longer after each failure", "Never retry", "Retry on a fixed 1s timer"], 1, "It stops retries from overwhelming a struggling service.")
  ] },
/* ---------- DAY 8 ---------- */
{ n: 8, phase: "HLD", title: "Reliability: rate limiting & resilience", anim: "bucket",
  concepts: [
    C("Rate limiting (token bucket)", "🚇",
      "A bucket holds tokens. Each entry through the turnstile uses one token. Tokens refill slowly, so a rush can pass until the bucket is empty.",
      "Token bucket: capacity = max burst, refill rate = sustained rate. Other options: fixed window, sliding window, leaky bucket. Key by user, API key or IP, often in Redis.",
      "Fixed window is simple but allows double bursts at window edges. Distributed limiting needs shared state or approximation.",
      "Where do you place the limiter, and what do you return when blocked? (429 + Retry-After.)"),
    C("Circuit breaker", "🔌",
      "A fuse in your house: when a fault repeats, it trips so the whole wiring does not burn.",
      "Closed → (failures pass threshold) → Open: calls fail fast → after a cool-down, Half-open: allow a probe. Success closes it again.",
      "Protects callers from cascading failure. You must decide the fallback (cached data, default, error).",
      "What should the user see while the breaker is open?"),
    C("Availability & the nines", "⏱️",
      "A shop open '99.9% of the time' can still be closed for almost 9 hours a year.",
      "Availability = uptime / total time. 99.9% ≈ 8.76 h/yr down, 99.99% ≈ 52 min/yr. Raise it with redundancy, failover and no single point of failure.",
      "Each extra nine costs far more. Match the target to business need.",
      "What single points of failure exist in a typical web stack?")
  ],
  quiz: [
    Q("Token bucket allows…", ["No bursts", "Bursts up to bucket size, refilling at a fixed rate", "Only one request at a time", "Unlimited requests"], 1, "Capacity sets the burst, refill sets the sustained rate."),
    Q("Circuit breaker in the OPEN state…", ["Sends all traffic as normal", "Fails fast without calling the dependency", "Restarts the server", "Doubles retries"], 1, "It stops hammering a failing dependency."),
    Q("99.9% availability allows about…", ["8.76 hours downtime per year", "52 minutes per year", "3 days per year", "No downtime"], 0, "0.1% of 8,760 hours ≈ 8.76 h."),
    Q("HTTP status for a rate-limited request?", ["200", "404", "429", "500"], 2, "429 Too Many Requests.")
  ] },
/* ---------- DAY 9 ---------- */
{ n: 9, phase: "HLD", title: "End-to-end: URL shortener & chat", anim: "shortener",
  concepts: [
    C("URL shortener design", "🔗",
      "A coat-check desk: hand over a big coat, get a tiny numbered token. Show the token later to get the coat back.",
      "API: POST /shorten, GET /{code} → redirect. Generate a unique ID, encode in base62 (7 chars ≈ 3.5 trillion codes). Store code → long URL. Reads far outnumber writes, so cache hot codes.",
      "Counter IDs are simple but predictable and need coordination. Hashing risks collisions. 301 is cached by browsers (fewer hits, no click count); 302 lets you track every click.",
      "How do you generate IDs across many servers without collisions?"),
    C("Read-heavy design", "📈",
      "A popular library book is requested a thousand times a day but written once.",
      "When reads dominate: cache aggressively, add read replicas, use a CDN, keep the write path simple.",
      "Eventual staleness is usually acceptable for reads. Protect the write path from being overwhelmed.",
      "Where would you place caches in the shortener?"),
    C("Chat app basics", "💬",
      "A phone call needs an open line; a voicemail box stores messages for when you are away.",
      "Clients keep a WebSocket to a chat server. Messages go to a store (per-conversation partition) and, if the receiver is online, are pushed immediately. Offline users fetch on reconnect. Acks give sent/delivered/read.",
      "Ordering, multi-device sync and group fan-out are the hard parts. Large groups need a fan-out-on-read or hybrid approach.",
      "How do you deliver a message to a user connected to a different chat server?")
  ],
  quiz: [
    Q("Which redirect lets you count every click (browser does not cache it)?", ["301", "302", "200", "404"], 1, "302 is temporary, so the browser asks you each time."),
    Q("A URL shortener is mostly…", ["Write-heavy", "Read-heavy, so cache hot codes", "CPU-bound", "Graph-based"], 1, "Many redirects per created link."),
    Q("7 base62 characters give about…", ["62 codes", "3.5 trillion codes", "1 million codes", "7 codes"], 1, "62^7 ≈ 3.5 × 10^12."),
    Q("Real-time chat delivery usually uses…", ["Email", "WebSocket, plus storage for offline users", "FTP", "Batch jobs nightly"], 1, "Push when online, store and sync when offline.")
  ] },
/* ---------- DAY 10 ---------- */
{ n: 10, phase: "LLD", title: "Design patterns I", anim: "observer",
  concepts: [
    C("Factory", "🍕",
      "You order 'pizza' and the kitchen decides which pizza object to make. You never handle the dough yourself.",
      "A factory centralises object creation behind a method, so callers depend on an interface and not on concrete classes.",
      "Adds a layer, but makes adding new types and changing construction easy.",
      "Where would a NotificationFactory (email/SMS/push) help?"),
    C("Strategy", "🧭",
      "A navigation app: fastest, shortest or avoid-tolls. Same goal, interchangeable algorithms.",
      "Define a common interface and inject the algorithm: PricingStrategy, PaymentStrategy. Swap at runtime without if/else chains.",
      "More classes, but follows Open/Closed. Use when behaviour varies and may grow.",
      "Replace a big switch on payment type with Strategy."),
    C("Observer", "🔔",
      "Subscribe to a YouTube channel and you are notified on every upload. The channel does not know who you are, just that you are subscribed.",
      "A Subject keeps a list of Observers and calls notify() on change. Observers register and unregister.",
      "Loose coupling, but notification order and cascading updates can surprise you. Remember to unsubscribe to avoid leaks.",
      "How does this relate to event-driven architecture?")
  ],
  quiz: [
    Q("Observer pattern is about…", ["Creating objects", "Notifying subscribers when a subject changes", "Hiding a class", "Caching"], 1, "One-to-many change notification."),
    Q("Strategy lets you…", ["Swap algorithms at runtime behind one interface", "Ensure one instance", "Clone objects", "Build a tree"], 0, "The behaviour is injected, not hard-coded."),
    Q("Factory centralises…", ["Object creation", "Network calls", "Logging", "Threading"], 0, "Callers get objects without knowing the concrete class."),
    Q("YouTube subscription notifications are best modelled with…", ["Singleton", "Observer", "Decorator", "Factory"], 1, "Subscribers get notified of channel updates.")
  ] },
/* ---------- DAY 11 ---------- */
{ n: 11, phase: "LLD", title: "Design patterns II + diagrams", anim: "state",
  concepts: [
    C("Singleton", "🏫",
      "A school has exactly one principal. Everyone refers to the same person.",
      "Ensure a class has one instance and a global access point (private constructor + static getter). Make it thread-safe.",
      "Hidden global state, hard to unit test. Prefer dependency injection of a single shared instance.",
      "When is Singleton a smell?"),
    C("Decorator", "☕",
      "A coffee order: add milk, add sugar, add caramel. Each add-on wraps the drink and changes the price.",
      "A decorator implements the same interface as the thing it wraps and adds behaviour before/after delegating.",
      "Flexible alternative to subclass explosions, but many small wrappers can be hard to trace.",
      "Model pizza toppings with Decorator."),
    C("State", "🚦",
      "A traffic light: behaviour depends on its current state (red, green, yellow), and each state knows what comes next.",
      "Put state-specific behaviour in state classes. The context delegates to the current state, which can switch the context's state.",
      "Replaces sprawling if/else on a status field. More classes, but each transition is explicit.",
      "Draw the state diagram of a vending machine.")
  ],
  quiz: [
    Q("Singleton's main risk?", ["It is slow", "Hidden global state and poor testability", "Uses too many classes", "Needs a database"], 1, "Global state couples code together."),
    Q("Decorator…", ["Adds behaviour by wrapping without changing the original", "Creates a copy", "Locks a resource", "Compresses data"], 0, "Wrapper has the same interface."),
    Q("State pattern replaces…", ["A big if/else on a status field", "Threads", "Database tables", "Network calls"], 0, "Behaviour moves into state objects."),
    Q("Vending machine in HasMoney state + item selected →", ["Idle", "Dispensing", "SoldOut", "Error"], 1, "Valid selection with money moves to Dispensing.")
  ] },
/* ---------- DAY 12 ---------- */
{ n: 12, phase: "LLD", title: "LLD problem: parking lot", anim: "parking",
  concepts: [
    C("Find the entities", "🅿️",
      "Read the story and underline the nouns: vehicle, spot, ticket, lot, gate, payment.",
      "Core classes: Vehicle (Car, Bike, Truck), ParkingSpot (type, free?), Ticket (spot, entry time), ParkingLot (floors, spots), Payment. Methods = the verbs: park, unpark, pay.",
      "Start simple and keep a clear owner for each responsibility. Avoid god classes.",
      "Which class assigns the spot, and why not Vehicle?"),
    C("Pricing with Strategy", "💰",
      "Fees differ for bikes, cars, weekends and hourly vs daily rates.",
      "PricingStrategy interface with calculate(ticket, exitTime). Implementations: HourlyPricing, FlatPricing. Inject into the lot.",
      "Easy to add promotions without touching ParkingLot. Slight indirection.",
      "How do you add a 'first 30 minutes free' rule?"),
    C("Extensibility (Open/Closed)", "🔧",
      "Adding an electric-vehicle bay should be a new piece, not a rebuild of the car park.",
      "Use enums or subclasses for vehicle/spot types, and a SpotAssignmentStrategy (nearest, cheapest). New types plug in without editing core logic.",
      "Do not over-engineer: model the extension points the interviewer hints at.",
      "What changes to support EV charging spots?")
  ],
  quiz: [
    Q("Core parking lot entities?", ["Vehicle, ParkingSpot, Ticket, ParkingLot", "User, Post, Comment", "Order, Cart, Item", "Node, Edge"], 0, "The nouns in the problem statement."),
    Q("Pricing that varies by vehicle/time fits…", ["Singleton", "PricingStrategy (Strategy pattern)", "Observer", "Prototype"], 1, "Inject the algorithm and swap as needed."),
    Q("A new vehicle type should require…", ["Rewriting ParkingLot", "Adding a new type/subclass without changing core logic", "A new database", "Removing tickets"], 1, "Open/Closed Principle."),
    Q("The fee is computed…", ["At entry", "At exit using entry time on the ticket", "At midnight", "Never"], 1, "Duration is only known when the vehicle leaves.")
  ] },
/* ---------- DAY 13 ---------- */
{ n: 13, phase: "LLD", title: "LLD problem: BookMyShow & concurrency", anim: "seatrace",
  concepts: [
    C("Double booking (race condition)", "🎬",
      "Two people see seat A5 as free and both click 'book' at the same instant. Both think they got it.",
      "Check-then-write is not atomic. Two requests read 'free' before either writes 'booked'.",
      "Fix with locks or atomic conditional updates. Never trust a read made before the write.",
      "Walk through the interleaving that causes a double booking."),
    C("Seat hold with TTL", "⏳",
      "A cinema usher puts a 'reserved' card on the seat for 5 minutes while you pay.",
      "On selection, create a temporary lock (row with expiry or Redis key with TTL). If payment succeeds, confirm. If not, the lock expires and the seat is freed.",
      "Needs cleanup for expired holds and care for clock skew. Improves UX over failing at payment time.",
      "What happens if payment succeeds after the hold expired?"),
    C("Pessimistic vs optimistic locking", "🔒",
      "Pessimistic: lock the door before you enter. Optimistic: enter freely, but check at the end nobody changed things (version number), retry if so.",
      "Pessimistic: SELECT ... FOR UPDATE. Optimistic: UPDATE ... WHERE id=? AND version=?; if 0 rows updated, retry or fail.",
      "Pessimistic is safe but reduces concurrency. Optimistic is great with low contention, wasteful when many fight for the same row.",
      "Which would you use for a very hot seat on a blockbuster launch?")
  ],
  quiz: [
    Q("Double booking happens because of…", ["A slow network", "A race condition between check and write", "A cache miss", "Too many indexes"], 1, "Check-then-write is not atomic."),
    Q("A seat hold with TTL…", ["Locks forever", "Expires automatically if payment is not completed", "Skips payment", "Needs no storage"], 1, "The temporary lock is released on timeout."),
    Q("Optimistic locking uses…", ["A version check at commit and retries on conflict", "Exclusive locks before reading", "No checks", "Two databases"], 0, "Detect conflicts at write time."),
    Q("Best DB-level guard against double booking?", ["Atomic conditional UPDATE ... WHERE status='FREE'", "A longer sleep", "Bigger server", "More indexes"], 0, "Only one concurrent update can match the condition.")
  ] },
/* ---------- DAY 14 ---------- */
{ n: 14, phase: "Mock", title: "Mock interviews & review", anim: "mock",
  concepts: [
    C("The interview framework", "🗺️",
      "Like building a house: ask what the family needs, plan rooms, then detail the plumbing.",
      "1) Clarify requirements 2) Estimate scale 3) API/data model 4) High-level diagram 5) Deep-dive one or two bottlenecks 6) Tradeoffs, failure modes, extensions.",
      "Do not jump to tools (Kafka, Redis). Justify each box with a requirement.",
      "Practise this on the news feed and ride-sharing problems."),
    C("Thinking out loud", "🗣️",
      "A passenger who narrates the route helps the driver correct course early.",
      "State assumptions, name alternatives, say why you choose one. Interviewers grade reasoning, not just the final diagram.",
      "Silence hides your thinking. Rambling hides your answer. Aim for short, structured statements.",
      "Record a 5-minute walkthrough and replay it."),
    C("Self-review loop", "🔁",
      "A coach watches the replay and lists three fixes.",
      "After each mock write: what was unclear, what tradeoff I missed, what number I estimated wrong. Revisit the matching concept cards and doubts.",
      "Deliberate review beats doing more mocks without reflection.",
      "List your top three weak topics from the doubts list.")
  ],
  quiz: [
    Q("First step of a system design interview?", ["Draw the database", "Clarify requirements", "Pick Kafka", "Write code"], 1, "Requirements drive everything else."),
    Q("Why discuss tradeoffs?", ["To fill time", "It shows judgement, since no design is perfect", "Interviewers require a fixed script", "To avoid drawing"], 1, "Designs are compromises."),
    Q("After the high-level sketch you should…", ["Stop", "Deep-dive into a bottleneck or the component the interviewer picks", "Redo estimation", "Start coding everything"], 1, "Depth shows seniority."),
    Q("If you get stuck…", ["Stay silent", "Think aloud, state an assumption and move forward", "Change the problem", "Give up"], 1, "Visible reasoning earns credit and lets the interviewer help.")
  ] }
];
