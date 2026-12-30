package main

import (
	"context"
	"os/exec"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	dockerMu   sync.Mutex
	dockerLast map[string]float64
)

func dockerOutput(args ...string) ([]string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, "docker", args...).Output()
	if err != nil {
		return nil, err
	}
	return strings.Split(strings.TrimSpace(string(out)), "\n"), nil
}

func readContainers() map[string]float64 {
	m := map[string]float64{}
	list, err := dockerOutput("ps", "-a", "--format", "{{.Names}}|{{.State}}")
	if err != nil {
		return m
	}
	for _, line := range list {
		name, state, ok := strings.Cut(strings.TrimSpace(line), "|")
		if !ok {
			continue
		}
		up := 0.0
		if state == "running" {
			up = 1
		}
		m["docker."+name+".up"] = up
	}
	stats, err := dockerOutput("stats", "--no-stream", "--format", "{{.Name}}|{{.CPUPerc}}|{{.MemPerc}}")
	if err != nil {
		return m
	}
	for _, line := range stats {
		p := strings.Split(strings.TrimSpace(line), "|")
		if len(p) != 3 || m["docker."+p[0]+".up"] != 1 {
			continue
		}
		if v, err := strconv.ParseFloat(strings.TrimSuffix(p[1], "%"), 64); err == nil {
			m["docker."+p[0]+".cpu"] = v
		}
		if v, err := strconv.ParseFloat(strings.TrimSuffix(p[2], "%"), 64); err == nil {
			m["docker."+p[0]+".ram"] = v
		}
	}
	return m
}

// watchContainers refreshes in the background because "docker stats" is slow.
func watchContainers() {
	if _, err := exec.LookPath("docker"); err != nil {
		return
	}
	for {
		m := readContainers()
		dockerMu.Lock()
		dockerLast = m
		dockerMu.Unlock()
		time.Sleep(3 * time.Second)
	}
}

func addContainers(m map[string]float64) {
	dockerMu.Lock()
	defer dockerMu.Unlock()
	for k, v := range dockerLast {
		m[k] = v
	}
}
