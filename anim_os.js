/* Operating Systems animations (use the engine in anim.js). */

ANIMS.os_ctx = {
  nodes: [{ id: "cpu", l: "CPU", e: "🧠", x: 50, y: 22 }, { id: "pa", l: "PCB of A", e: "📋", x: 14, y: 78 }, { id: "pb", l: "PCB of B", e: "📋", x: 86, y: 78 }, { id: "t", l: "Timer", e: "⏰", x: 86, y: 18 }],
  edges: [["cpu", "pa"], ["cpu", "pb"], ["t", "cpu"]],
  scripts: {
    "Context switch A → B": async a => {
      a.sub("cpu", "running A"); a.mark("cpu", "ok"); a.say("Process A is running on the CPU."); await a.wait(900);
      a.say("⏰ Timer interrupt fires: A's time slice is over."); await a.send("t", "cpu", { label: "interrupt", cls: "y" });
      a.say("1. Save A's registers and program counter into A's PCB."); await a.send("cpu", "pa", { label: "save regs+PC", cls: "r" }); a.badge("pa", "READY");
      a.say("2. Scheduler picks B. Load B's saved registers from its PCB."); await a.send("pb", "cpu", { label: "load regs+PC", cls: "g" }); a.badge("pb", "RUNNING");
      a.sub("cpu", "running B"); a.flash("cpu");
      a.say("B resumes exactly where it stopped. This switching is pure overhead: no user work happens during it.");
    }
  }
};

ANIMS.os_rr = {
  nodes: [{ id: "q", l: "Ready queue", e: "🧍", x: 14, y: 50 }, { id: "cpu", l: "CPU", e: "🧠", x: 55, y: 50 }, { id: "done", l: "Finished", e: "✅", x: 90, y: 50 }],
  edges: [["q", "cpu"], ["cpu", "done"], ["cpu", "q"]],
  scripts: {
    "Round Robin (q = 2)": async a => {
      let queue = [{ n: "P1", rem: 5 }, { n: "P2", rem: 3 }, { n: "P3", rem: 1 }], t = 0;
      const show = () => a.badge("q", queue.map(x => x.n).join(" "));
      a.say("P1 needs 5, P2 needs 3, P3 needs 1 time units. Quantum is 2."); show(); await a.wait(800);
      while (queue.length) {
        const p = queue.shift(); show(); await a.send("q", "cpu", { label: p.n, dur: 600 });
        const run = Math.min(2, p.rem); a.sub("cpu", p.n); a.say(`t=${t}: ${p.n} runs for ${run}`); await a.wait(600 * run); t += run; p.rem -= run;
        if (p.rem > 0) { a.say(`t=${t}: ${p.n} quantum expired, ${p.rem} left → back of the queue`); queue.push(p); await a.send("cpu", "q", { label: p.n, cls: "y", dur: 600 }); show(); }
        else { a.say(`t=${t}: ${p.n} finished`); await a.send("cpu", "done", { label: p.n, cls: "g", dur: 600 }); }
      }
      a.sub("cpu", ""); a.say("All done at t=9. Everyone got the CPU quickly, which is good response time.");
    },
    "FCFS convoy effect": async a => {
      let queue = [{ n: "Long", rem: 8 }, { n: "S1", rem: 1 }, { n: "S2", rem: 1 }], t = 0;
      const show = () => a.badge("q", queue.map(x => x.n).join(" "));
      a.say("A long job (8) arrives just before two tiny jobs (1 each)."); show(); await a.wait(800);
      while (queue.length) {
        const p = queue.shift(); show(); await a.send("q", "cpu", { label: p.n, dur: 600 });
        a.sub("cpu", p.n); a.say(`t=${t}: ${p.n} runs to completion (${p.rem})`); await a.wait(Math.min(p.rem, 4) * 450); t += p.rem;
        await a.send("cpu", "done", { label: p.n, cls: "g", dur: 600 });
      }
      a.sub("cpu", ""); a.say("S1 waited 8 and S2 waited 9 behind the long job, so the average wait is 5.67. Shortest-job-first would give 1.");
    }
  }
};

ANIMS.os_race = {
  nodes: [{ id: "t1", l: "Thread 1", e: "🧵", x: 12, y: 20 }, { id: "t2", l: "Thread 2", e: "🧵", x: 12, y: 80 }, { id: "m", l: "counter", e: "🔢", x: 62, y: 50 }, { id: "lk", l: "Mutex", e: "🔑", x: 88, y: 50 }],
  edges: [["t1", "m"], ["t2", "m"]],
  scripts: {
    "Without a lock (bug)": async a => {
      a.sub("m", "= 0"); a.say("Both threads run counter++. Expected final value: 2.");
      await a.send("m", "t1", { label: "read 0", cls: "g" }); a.sub("t1", "has 0");
      a.say("Thread 2 reads before Thread 1 has written."); await a.send("m", "t2", { label: "read 0", cls: "g" }); a.sub("t2", "has 0");
      a.say("Each computes 0 + 1 = 1."); await a.wait(700);
      await a.send("t1", "m", { label: "write 1" }); a.sub("m", "= 1");
      await a.send("t2", "m", { label: "write 1" }); a.flash("m", "bad");
      a.say("Final counter = 1, not 2. One increment was lost: a race condition.");
    },
    "With a mutex": async a => {
      a.sub("m", "= 0"); a.say("Thread 1 locks the mutex first."); await a.send("t1", "lk", { label: "lock ✔", cls: "g" }); a.mark("lk", "ok");
      a.say("Thread 2 tries to lock → must wait."); await a.send("t2", "lk", { label: "lock?", cls: "y" }); await a.send("lk", "t2", { label: "wait…", cls: "r" });
      a.say("Thread 1 reads, adds and writes inside the critical section."); await a.send("m", "t1", { label: "read 0" }); await a.send("t1", "m", { label: "write 1", cls: "g" }); a.sub("m", "= 1");
      a.say("Thread 1 unlocks."); await a.send("t1", "lk", { label: "unlock" }); a.mark("lk", "ok", false);
      a.say("Now Thread 2 gets the lock and reads 1."); await a.send("lk", "t2", { label: "lock ✔", cls: "g" });
      await a.send("m", "t2", { label: "read 1" }); await a.send("t2", "m", { label: "write 2", cls: "g" }); a.sub("m", "= 2"); a.flash("m");
      a.say("Final counter = 2. Correct, because the critical section ran one thread at a time.");
    }
  }
};

ANIMS.os_deadlock = {
  nodes: [{ id: "p1", l: "Process 1", e: "🧑", x: 14, y: 22 }, { id: "p2", l: "Process 2", e: "🧑", x: 14, y: 78 }, { id: "r1", l: "Lock R1", e: "🔒", x: 86, y: 22 }, { id: "r2", l: "Lock R2", e: "🔒", x: 86, y: 78 }],
  edges: [["p1", "r1"], ["p1", "r2"], ["p2", "r1"], ["p2", "r2"]],
  scripts: {
    "Deadlock": async a => {
      a.say("P1 locks R1."); await a.send("p1", "r1", { label: "lock R1", cls: "g" }); a.mark("r1", "ok");
      a.say("P2 locks R2."); await a.send("p2", "r2", { label: "lock R2", cls: "g" }); a.mark("r2", "ok");
      a.say("P1 now wants R2, but P2 holds it."); await a.send("p1", "r2", { label: "want R2", cls: "y" }); await a.send("r2", "p1", { label: "busy", cls: "r" });
      a.say("P2 now wants R1, but P1 holds it."); await a.send("p2", "r1", { label: "want R1", cls: "y" }); await a.send("r1", "p2", { label: "busy", cls: "r" });
      a.mark("p1", "bad"); a.mark("p2", "bad");
      a.say("💀 Circular wait: P1 waits for P2 and P2 waits for P1. Nobody can ever proceed.");
    },
    "Fix: lock ordering": async a => {
      a.say("New rule: everyone locks R1 first, then R2.");
      a.say("P1 locks R1."); await a.send("p1", "r1", { label: "lock R1", cls: "g" }); a.mark("r1", "ok");
      a.say("P2 also tries R1 first → waits (no partial hold)."); await a.send("p2", "r1", { label: "lock R1?", cls: "y" }); await a.send("r1", "p2", { label: "wait", cls: "r" });
      a.say("P1 locks R2, does its work, releases both."); await a.send("p1", "r2", { label: "lock R2", cls: "g" }); a.mark("r2", "ok"); await a.wait(700);
      await a.sendMany([["p1", "r1", { label: "release" }], ["p1", "r2", { label: "release" }]]); a.mark("r1", "ok", false); a.mark("r2", "ok", false);
      a.say("P2 now proceeds in the same order."); await a.send("r1", "p2", { label: "lock R1 ✔", cls: "g" }); await a.send("p2", "r2", { label: "lock R2", cls: "g" }); a.flash("p2");
      a.say("No cycle is possible, so no deadlock.");
    }
  }
};

ANIMS.os_paging = {
  nodes: [{ id: "cpu", l: "CPU", e: "🧠", x: 8, y: 50 }, { id: "pt", l: "Page table", e: "📑", x: 38, y: 50 }, { id: "ram", l: "RAM frames", e: "🧱", x: 72, y: 20 }, { id: "disk", l: "Disk", e: "💽", x: 90, y: 80 }],
  edges: [["cpu", "pt"], ["pt", "ram"], ["pt", "disk"], ["disk", "ram"]],
  scripts: {
    "Page hit, then page fault": async a => {
      a.sub("pt", "p2→f5  p7→∅");
      a.say("CPU generates logical address: page 2, offset 100."); await a.send("cpu", "pt", { label: "page 2" });
      a.say("Page table says page 2 is in frame 5."); a.flash("pt"); await a.send("pt", "ram", { label: "frame 5 + 100", cls: "g" }); a.flash("ram");
      a.say("Hit. Data returned."); await a.send("ram", "cpu", { label: "data", cls: "g" });
      a.say("Next address: page 7."); await a.send("cpu", "pt", { label: "page 7" });
      a.say("Page 7 is not in memory → PAGE FAULT (trap to OS)."); a.flash("pt", "bad"); await a.send("pt", "cpu", { label: "page fault!", cls: "r" });
      a.say("OS finds the page on disk."); await a.send("cpu", "disk", { label: "read p7", cls: "y", dur: 1100 });
      a.say("Loads it into a free frame (say 9)."); await a.send("disk", "ram", { label: "p7 → f9", cls: "g", dur: 1100 }); a.flash("ram");
      a.sub("pt", "p2→f5  p7→f9"); a.say("Updates the page table and restarts the instruction. This time it hits."); await a.send("cpu", "pt", { label: "page 7" }); await a.send("pt", "ram", { label: "frame 9", cls: "g" });
    }
  }
};

(function () {
  const REF = [7, 0, 1, 2, 0, 3, 0, 4];
  const mk = algo => async a => {
    let frames = [null, null, null], faults = 0, last = {}, loaded = {};
    a.say(`3 frames, ${algo}. Reference string: ${REF.join(", ")}`); await a.wait(900);
    for (let i = 0; i < REF.length; i++) {
      const p = REF[i]; a.sub("ref", "page " + p); await a.send("ref", "f1", { label: "" + p, dur: 450 });
      const at = frames.indexOf(p);
      if (at >= 0) { a.say(`${p}: already in a frame → HIT`); a.flash("f" + at, "ok"); }
      else {
        faults++; let v = frames.indexOf(null);
        if (v < 0) {
          v = 0;
          for (let k = 1; k < 3; k++) { const key = algo === "FIFO" ? loaded : last; if (key[frames[k]] < key[frames[v]]) v = k; }
          a.say(`${p}: PAGE FAULT → evict ${frames[v]} (${algo === "FIFO" ? "oldest loaded" : "least recently used"})`);
        } else a.say(`${p}: PAGE FAULT → free frame`);
        frames[v] = p; loaded[p] = i; a.flash("f" + v, "bad");
      }
      last[p] = i; frames.forEach((x, k) => a.sub("f" + k, x == null ? "—" : "" + x)); a.badge("ref", "faults " + faults);
      await a.wait(700);
    }
    a.say(`Total page faults with ${algo}: ${faults}.`);
  };
  ANIMS.os_pagerepl = {
    nodes: [{ id: "ref", l: "Next page", e: "📄", x: 50, y: 16 }, { id: "f0", l: "Frame 0", e: "🧱", x: 24, y: 66 }, { id: "f1", l: "Frame 1", e: "🧱", x: 50, y: 66 }, { id: "f2", l: "Frame 2", e: "🧱", x: 76, y: 66 }],
    edges: [["ref", "f0"], ["ref", "f1"], ["ref", "f2"]],
    scripts: { "FIFO": mk("FIFO"), "LRU": mk("LRU") }
  };
})();

ANIMS.os_fs = {
  nodes: [{ id: "app", l: "App", e: "📱", x: 8, y: 50 }, { id: "fs", l: "File system", e: "🗂️", x: 36, y: 50 }, { id: "jr", l: "Journal", e: "📓", x: 64, y: 16 }, { id: "cache", l: "Page cache", e: "⚡", x: 64, y: 84 }, { id: "disk", l: "Disk", e: "💽", x: 91, y: 50 }],
  edges: [["app", "fs"], ["fs", "jr"], ["fs", "cache"], ["jr", "disk"], ["cache", "disk"], ["fs", "disk"]],
  scripts: {
    "read('a.txt')": async a => {
      a.say("App calls read on a.txt."); await a.send("app", "fs", { label: "read a.txt" });
      a.say("Directory lookup: 'a.txt' → inode 42. The inode lists its data blocks."); a.sub("fs", "a.txt→inode 42"); a.flash("fs"); await a.wait(900);
      a.say("Check the page cache first."); await a.send("fs", "cache", { label: "blk 907?" }); a.flash("cache", "bad");
      a.say("Miss → read block 907 from disk."); await a.send("cache", "disk", { label: "read 907", cls: "y", dur: 1100 }); await a.send("disk", "cache", { label: "data", cls: "g", dur: 1100 });
      await a.send("cache", "app", { label: "bytes", cls: "g", dur: 1000 });
      a.say("Next read of the same block is a cache hit and never touches the disk.");
    },
    "Write + crash with journal": async a => {
      a.say("App writes to a file."); await a.send("app", "fs", { label: "write" });
      a.say("1. Write the intent to the journal first."); await a.send("fs", "jr", { label: "intent: blk 907", cls: "y" }); a.sub("jr", "txn pending");
      a.say("2. Commit the journal entry."); await a.send("jr", "disk", { label: "commit ✔", cls: "g" }); a.sub("jr", "txn committed");
      a.say("3. Apply the change in place on the disk."); await a.send("fs", "disk", { label: "apply", dur: 1200 });
      a.say("💥 Power fails in the middle of applying!"); a.flash("disk", "bad"); a.mark("disk", "bad"); await a.wait(1100);
      a.say("On reboot the OS reads the journal: committed but not applied."); await a.send("jr", "fs", { label: "replay", cls: "y" });
      await a.send("fs", "disk", { label: "re-apply", cls: "g" }); a.mark("disk", "bad", false); a.flash("disk"); a.sub("jr", "cleared");
      a.say("Consistent again, with no slow full-disk scan (fsck) needed.");
    }
  }
};
