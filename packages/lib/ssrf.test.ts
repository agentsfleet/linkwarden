import { describe, expect, it } from "vitest";
import {
  assertUrlIsSafeForServerSideFetch,
  isHostnameBlockedForServerSideFetch,
  isIpAddressBlockedForServerSideFetch,
  UnsafeUrlError,
} from "./ssrf";

describe("ssrf guard", () => {
  it("blocks localhost hostnames", () => {
    expect(isHostnameBlockedForServerSideFetch("localhost")).toBe(true);
    expect(isHostnameBlockedForServerSideFetch("subdomain.localhost")).toBe(
      true
    );
  });

  it("blocks single-label internal hostnames", () => {
    expect(isHostnameBlockedForServerSideFetch("meilisearch")).toBe(true);
    expect(isHostnameBlockedForServerSideFetch("postgres")).toBe(true);
  });

  it("blocks private and loopback IP literals", () => {
    expect(isIpAddressBlockedForServerSideFetch("127.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("169.254.169.254")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("10.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("100.64.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("172.16.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("192.168.1.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("224.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("255.255.255.255")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("fc00::1")).toBe(true);
  });

  it("allows public hostnames that resolve to public IPs", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("https://example.com", {
        lookup: async () => [{ address: "93.184.216.34", family: 4 }],
      })
    ).resolves.toBeInstanceOf(URL);
  });

  it("blocks hostnames that resolve to private IPs", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("https://example.com", {
        lookup: async () => [{ address: "10.0.0.8", family: 4 }],
      })
    ).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("blocks IPv6 loopback literals", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("http://[::1]/")
    ).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("blocks IPv4-mapped IPv6 addresses in every textual form", () => {
    // What `new URL()` emits for http://[::ffff:169.254.169.254]/ — the host
    // parser folds the dotted tail into hex, so dotted-only matching misses it.
    expect(isIpAddressBlockedForServerSideFetch("::ffff:a9fe:a9fe")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:169.254.169.254")).toBe(
      true
    );
    expect(
      isIpAddressBlockedForServerSideFetch("0:0:0:0:0:ffff:a9fe:a9fe")
    ).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::FFFF:A9FE:A9FE")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("[::ffff:a9fe:a9fe]")).toBe(
      true
    );
    expect(isIpAddressBlockedForServerSideFetch("::ffff:7f00:1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:127.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:a00:1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:10.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:a00:0001")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:c0a8:101")).toBe(true);
  });

  it("blocks IPv4-compatible, NAT64 and 6to4 addresses carrying internal IPv4", () => {
    expect(isIpAddressBlockedForServerSideFetch("::7f00:1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::127.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("64:ff9b::a9fe:a9fe")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("64:ff9b::169.254.169.254")).toBe(
      true
    );
    expect(isIpAddressBlockedForServerSideFetch("64:ff9b:1::1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("2002:a9fe:a9fe::1")).toBe(true);
  });

  it("does not let a dotted tail dodge the IPv6 rules", () => {
    expect(isIpAddressBlockedForServerSideFetch("fe80::8.8.8.8")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("fe80::808:808")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("fc00::8.8.8.8")).toBe(true);
  });

  it("still allows public addresses, including IPv6 literals", () => {
    expect(isIpAddressBlockedForServerSideFetch("93.184.216.34")).toBe(false);
    expect(
      isIpAddressBlockedForServerSideFetch("2606:4700:4700::1111")
    ).toBe(false);
    expect(
      isIpAddressBlockedForServerSideFetch("[2606:4700:4700::1111]")
    ).toBe(false);
    expect(
      isIpAddressBlockedForServerSideFetch(
        "2606:2800:220:1:248:1893:25c8:1946"
      )
    ).toBe(false);
    expect(isIpAddressBlockedForServerSideFetch("64:ff9b::808:808")).toBe(false);
    // IPv4-mapped addresses are judged by the IPv4 rules, so a mapped public
    // address is allowed in both the dotted and the hex textual form.
    expect(isIpAddressBlockedForServerSideFetch("::ffff:93.184.216.34")).toBe(
      false
    );
    expect(isIpAddressBlockedForServerSideFetch("::ffff:5db8:d822")).toBe(false);
  });

  it("fails closed on unparsable IP literals", () => {
    expect(isIpAddressBlockedForServerSideFetch("")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("not-an-ip")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("[::1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("017.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("1.2.3.4%eth0")).toBe(true);
  });

  it("blocks IPv4-mapped IPv6 literals inside URLs", async () => {
    for (const url of [
      "http://[::ffff:169.254.169.254]/",
      "http://[::ffff:127.0.0.1]/",
      "http://[0:0:0:0:0:ffff:a9fe:a9fe]/",
      "http://[::127.0.0.1]/",
      "http://[64:ff9b::a9fe:a9fe]/",
      "http://[fe80::8.8.8.8]/",
    ]) {
      await expect(assertUrlIsSafeForServerSideFetch(url)).rejects.toBeInstanceOf(
        UnsafeUrlError
      );
    }
  });

  it("allows a public IPv4-mapped IPv6 literal inside a URL", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("http://[::ffff:5db8:d822]/")
    ).resolves.toBeInstanceOf(URL);
  });

  it("honours the allowPrivateNetworkAccess escape hatch", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("http://127.0.0.1/", {
        allowPrivateNetworkAccess: true,
      })
    ).resolves.toBeInstanceOf(URL);
  });

  it("blocks AAAA answers that carry an IPv4-mapped address", async () => {
    for (const address of [
      "::ffff:a9fe:a9fe",
      "::ffff:7f00:1",
      "::7f00:1",
      "64:ff9b::a9fe:a9fe",
    ]) {
      await expect(
        assertUrlIsSafeForServerSideFetch("https://example.com", {
          lookup: async () => [{ address, family: 6 }],
        })
      ).rejects.toBeInstanceOf(UnsafeUrlError);
    }
  });

  it("treats bracketed IPv6 literals as IP literals, not hostnames", () => {
    expect(isHostnameBlockedForServerSideFetch("[::ffff:a9fe:a9fe]")).toBe(true);
    expect(isHostnameBlockedForServerSideFetch("[::1]")).toBe(true);
    expect(isHostnameBlockedForServerSideFetch("[2606:4700:4700::1111]")).toBe(
      false
    );
  });
});
