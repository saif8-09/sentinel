package main

import (
	"bytes"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"runtime"
	"time"

	"github.com/shirou/gopsutil/v4/cpu"
	"github.com/shirou/gopsutil/v4/disk"
	"github.com/shirou/gopsutil/v4/host"
	"github.com/shirou/gopsutil/v4/mem"
	"github.com/shirou/gopsutil/v4/net"
	"github.com/shirou/gopsutil/v4/process"
)

type netPrev struct {
	t      time.Time
	rx, tx uint64
}

func collect(prev *netPrev) map[string]float64 {
	m := map[string]float64{}
	if c, err := cpu.Percent(time.Second, false); err == nil && len(c) > 0 {
		m["cpu"] = c[0]
	}
	if v, err := mem.VirtualMemory(); err == nil {
		m["ram"] = v.UsedPercent
	}
	if s, err := mem.SwapMemory(); err == nil {
		m["swap"] = s.UsedPercent
	}
	path := "/"
	if runtime.GOOS == "windows" {
		path = "C:\\"
	}
	if d, err := disk.Usage(path); err == nil {
		m["disk"] = d.UsedPercent
	}
	if up, err := host.Uptime(); err == nil {
		m["uptime"] = float64(up)
	}
	if pids, err := process.Pids(); err == nil {
		m["processes"] = float64(len(pids))
	}
	if io, err := net.IOCounters(false); err == nil && len(io) > 0 {
		now := time.Now()
		if !prev.t.IsZero() {
			secs := now.Sub(prev.t).Seconds()
			m["net_in_kbps"] = float64(io[0].BytesRecv-prev.rx) / 1024 / secs
			m["net_out_kbps"] = float64(io[0].BytesSent-prev.tx) / 1024 / secs
		}
		prev.t, prev.rx, prev.tx = now, io[0].BytesRecv, io[0].BytesSent
	}
	return m
}

func send(client *http.Client, server, token, name string, m map[string]float64) error {
	body, _ := json.Marshal(map[string]any{"resource": name, "metrics": m})
	req, err := http.NewRequest("POST", server+"/api/ingest", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Agent-Token", token)
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("server replied %s", resp.Status)
	}
	return nil
}

func main() {
	host, _ := os.Hostname()
	server := flag.String("server", "https://192.168.56.1:8443", "Sentinel backend URL")
	name := flag.String("name", host, "resource name registered in Sentinel")
	token := flag.String("token", os.Getenv("SENTINEL_TOKEN"), "agent token (default: SENTINEL_TOKEN)")
	ca := flag.String("ca", "/etc/sentinel-agent.crt", "server certificate to trust")
	interval := flag.Duration("interval", time.Second, "collection interval")
	flag.Parse()

	if *token == "" {
		log.Fatal("no agent token: set SENTINEL_TOKEN")
	}
	pem, err := os.ReadFile(*ca)
	if err != nil {
		log.Fatalf("cannot read certificate: %v", err)
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(pem) {
		log.Fatalf("invalid certificate: %s", *ca)
	}
	client := &http.Client{
		Timeout:   5 * time.Second,
		Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: roots, MinVersion: tls.VersionTLS12}},
	}
	prev := &netPrev{}
	log.Printf("agent started: resource=%s server=%s interval=%s", *name, *server, *interval)
	go watchContainers()
	for {
		m := collect(prev)
		addContainers(m)
		if err := send(client, *server, *token, *name, m); err != nil {
			log.Printf("send failed: %v", err)
		}
		time.Sleep(*interval)
	}
}