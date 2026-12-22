/* Acronyms and short forms shown under headings: "TTL = Time To Live", "LB = Load Balancer".
   1) acronym found in a heading -> show its full form.  2) heading is a well-known phrase -> show its short form. */
const ACRONYMS = {
  /* networking / web */ DNS: "Domain Name System", CDN: "Content Delivery Network", TTL: "Time To Live", IP: "Internet Protocol", TCP: "Transmission Control Protocol", UDP: "User Datagram Protocol",
  HTTP: "HyperText Transfer Protocol", HTTPS: "HTTP Secure", TLS: "Transport Layer Security", SSL: "Secure Sockets Layer", REST: "Representational State Transfer", GRPC: "Google Remote Procedure Call", RPC: "Remote Procedure Call",
  API: "Application Programming Interface", URL: "Uniform Resource Locator", TLD: "Top-Level Domain", JWT: "JSON Web Token", JSON: "JavaScript Object Notation", CORS: "Cross-Origin Resource Sharing", WS: "WebSocket",
  /* design / data */ SQL: "Structured Query Language", NOSQL: "Not Only SQL", ACID: "Atomicity, Consistency, Isolation, Durability", BASE: "Basically Available, Soft state, Eventually consistent",
  CAP: "Consistency, Availability, Partition tolerance", SOLID: "Single responsibility, Open/closed, Liskov substitution, Interface segregation, Dependency inversion", QPS: "Queries Per Second", RPS: "Requests Per Second",
  TPS: "Transactions Per Second", SLA: "Service Level Agreement", SLO: "Service Level Objective", SLI: "Service Level Indicator", SPOF: "Single Point Of Failure", HA: "High Availability", DLQ: "Dead Letter Queue",
  LRU: "Least Recently Used", LFU: "Least Frequently Used", FIFO: "First In, First Out", LIFO: "Last In, First Out", CRUD: "Create, Read, Update, Delete", ORM: "Object-Relational Mapping", UUID: "Universally Unique Identifier",
  CQRS: "Command Query Responsibility Segregation", WAL: "Write-Ahead Log", RAM: "Random Access Memory", CPU: "Central Processing Unit", I: "", P99: "99th percentile latency", P95: "95th percentile latency",
  OCP: "Open/Closed Principle", SRP: "Single Responsibility Principle", LSP: "Liskov Substitution Principle", DIP: "Dependency Inversion Principle", ISP: "Interface Segregation Principle", LLD: "Low-Level Design", HLD: "High-Level Design",
  /* operating systems */ OS: "Operating System", PCB: "Process Control Block", PID: "Process ID", TLB: "Translation Lookaside Buffer", MMU: "Memory Management Unit", FCFS: "First Come, First Served",
  SJF: "Shortest Job First", SRTF: "Shortest Remaining Time First", RR: "Round Robin", MLFQ: "Multilevel Feedback Queue", IPC: "Inter-Process Communication", DMA: "Direct Memory Access", RAID: "Redundant Array of Independent Disks",
  IO: "Input / Output", "I/O": "Input / Output", SSD: "Solid-State Drive", HDD: "Hard Disk Drive", NFS: "Network File System", FAT: "File Allocation Table", SCAN: "Elevator disk-scheduling algorithm", SSTF: "Shortest Seek Time First",
  VM: "Virtual Machine", PC: "Program Counter", CAS: "Compare-And-Swap", OOM: "Out Of Memory", COW: "Copy-On-Write", POSIX: "Portable Operating System Interface", ISR: "Interrupt Service Routine"
};
delete ACRONYMS.I;
/* well-known phrases -> [text to look for in a heading, the short form people really use, full form to show] */
const SHORT_FORMS = [
  ["load balancer", "LB", "Load Balancer"], ["message queue", "MQ", "Message Queue"], ["round robin", "RR", "Round Robin"], ["virtual memory", "VM", "Virtual Memory"],
  ["dead letter queue", "DLQ", "Dead Letter Queue"], ["single point of failure", "SPOF", "Single Point Of Failure"], ["high availability", "HA", "High Availability"],
  ["non-functional requirements", "NFR", "Non-Functional Requirements"], ["service level agreement", "SLA", "Service Level Agreement"], ["process control block", "PCB", "Process Control Block"],
  ["system call", "syscall", "System Call"], ["open/closed", "OCP", "Open/Closed Principle"], ["single responsibility", "SRP", "Single Responsibility Principle"],
  ["inter-process communication", "IPC", "Inter-Process Communication"], ["compare-and-swap", "CAS", "Compare-And-Swap"], ["write-ahead log", "WAL", "Write-Ahead Log"],
  ["time to live", "TTL", "Time To Live"], ["queries per second", "QPS", "Queries Per Second"], ["domain name system", "DNS", "Domain Name System"]
];
function abbrFor(title) {
  const t = String(title || ""), out = [], seen = new Set();
  /* acronyms written in the heading itself */
  (t.match(/[A-Za-z][A-Za-z0-9/]*/g) || []).forEach(w => { const k = w.toUpperCase(); if (ACRONYMS[k] && !seen.has(k) && (w === k || /^(gRPC|NoSQL|HTTPS?)$/.test(w))) { seen.add(k); out.push({ s: w, f: ACRONYMS[k] }); } });
  /* well-known phrases */
  const low = t.toLowerCase(); SHORT_FORMS.forEach(([ph, sh, full]) => { if (low.includes(ph) && !out.some(o => o.s.toUpperCase() === sh.toUpperCase())) out.push({ s: sh, f: full }); });
  return out;
}
function abbrChips(title, cls = "abbrs") {
  const a = abbrFor(title); if (!a.length) return "";
  return `<div class="${cls}">${a.map(o => `<span class="abbr" title="${esc(o.s)} stands for ${esc(o.f)}"><b>${esc(o.s)}</b> = ${esc(o.f)}</span>`).join("")}</div>`;
}
