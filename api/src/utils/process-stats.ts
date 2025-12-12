import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface ProcessStats {
  pid: number;
  cpu: number; // CPU percentage
  memory: number; // Memory in bytes
  memoryPercent: number; // Memory percentage
}

/**
 * Get process statistics (CPU and memory usage) for a given PID
 * Works on macOS and Linux
 */
export async function getProcessStats(pid: number): Promise<ProcessStats | null> {
  try {
    const platform = process.platform;

    if (platform === "darwin") {
      // macOS: use ps command
      const { stdout } = await execAsync(`ps -p ${pid} -o pid=,pcpu=,rss=,pmem=`);
      const lines = stdout.trim().split("\n");
      if (lines.length === 0 || !lines[0].trim()) {
        return null;
      }

      const parts = lines[0].trim().split(/\s+/);
      if (parts.length < 4) {
        return null;
      }

      return {
        pid: parseInt(parts[0], 10),
        cpu: parseFloat(parts[1]) || 0,
        memory: (parseInt(parts[2], 10) || 0) * 1024, // RSS is in KB, convert to bytes
        memoryPercent: parseFloat(parts[3]) || 0,
      };
    } else if (platform === "linux") {
      // Linux: use ps command with similar options
      const { stdout } = await execAsync(`ps -p ${pid} -o pid=,pcpu=,rss=,pmem= 2>/dev/null`);
      const lines = stdout.trim().split("\n");
      if (lines.length === 0 || !lines[0].trim()) {
        return null;
      }

      const parts = lines[0].trim().split(/\s+/);
      if (parts.length < 4) {
        return null;
      }

      return {
        pid: parseInt(parts[0], 10),
        cpu: parseFloat(parts[1]) || 0,
        memory: (parseInt(parts[2], 10) || 0) * 1024, // RSS is in KB, convert to bytes
        memoryPercent: parseFloat(parts[3]) || 0,
      };
    } else {
      // Windows or other platforms - return null for now
      return null;
    }
  } catch {
    // Process might have exited or permission denied
    return null;
  }
}

/**
 * Get statistics for multiple processes
 */
export async function getMultipleProcessStats(pids: number[]): Promise<Map<number, ProcessStats>> {
  const results = new Map<number, ProcessStats>();

  if (pids.length === 0) {
    return results;
  }

  // Run in parallel for better performance
  const statsPromises = pids.map(async (pid) => {
    const stats = await getProcessStats(pid);
    if (stats) {
      results.set(pid, stats);
    }
  });

  await Promise.all(statsPromises);
  return results;
}

/**
 * Get all Chrome child processes for a given parent PID
 * Chrome spawns multiple helper processes
 */
export async function getChromeProcessTree(parentPid: number): Promise<ProcessStats[]> {
  try {
    const platform = process.platform;
    const processes: ProcessStats[] = [];

    // First get the parent process stats
    const parentStats = await getProcessStats(parentPid);
    if (parentStats) {
      processes.push(parentStats);
    }

    if (platform === "darwin" || platform === "linux") {
      // Get all child processes using pgrep
      try {
        const { stdout } = await execAsync(`pgrep -P ${parentPid}`);
        const childPids = stdout
          .trim()
          .split("\n")
          .filter((p) => p.trim())
          .map((p) => parseInt(p.trim(), 10));

        // Get stats for each child and their children recursively
        for (const childPid of childPids) {
          const childProcesses = await getChromeProcessTree(childPid);
          processes.push(...childProcesses);
        }
      } catch {
        // pgrep returns non-zero if no children found
      }
    }

    return processes;
  } catch {
    return [];
  }
}

/**
 * Aggregate stats for all processes in a tree
 */
export function aggregateProcessStats(processes: ProcessStats[]): {
  totalCpu: number;
  totalMemory: number;
  processCount: number;
} {
  return {
    totalCpu: processes.reduce((sum, p) => sum + p.cpu, 0),
    totalMemory: processes.reduce((sum, p) => sum + p.memory, 0),
    processCount: processes.length,
  };
}
