# Lesson 3: From browser request to your server

## DNS: names to IPs
DNS translates domain and subdomain names into IP addresses. You type `shop.example.com` because names are for humans; packets are routed by IP. A DNS record is just that mapping.

## Where the IP comes from
The IP belongs to the machine you rented, so it is assigned by the provider (AWS, etc.), not something you invent. You point DNS records at it.

## Firewall / security group
Before a request reaches us it must pass a firewall. A *security group* is a set of rules listing which ports may receive traffic and from where; everything else is dropped.

- **SSH (port 22):** log in to the instance from the terminal to run operations.
- **HTTP (port 80):** plain web traffic.
- **HTTPS (port 443):** encrypted web traffic.

Typical setup: allow 22 only from your own IP, allow 80 and 443 from anywhere.

## Proxy vs reverse proxy
A proxy is a **stand-in**: a machine that receives traffic and forwards it, so the two real parties *never talk directly*. The direction of "on behalf of" is the whole difference.

![alt text](imgs/image.png)

- **Forward proxy** stands in front of *clients* and goes out to the internet for them. The destination sees the proxy's IP, not yours. That is what VPNs and corporate filters do.
- **Reverse proxy** stands in front of *servers* and answers clients for them. Clients think they are talking to the site; the proxy decides which internal app handles each request. It is called *reverse* only because it faces the opposite direction.

## Reverse proxy (Nginx)
Nginx (pronounced "engine-x") in front of your apps means redirects and configs are handled from one centralized place instead of spread across each app.

- **One entry point:** public 443 is open in exactly one place; the app listens only on `localhost`, unreachable from outside.
- **Routing:** `/api` to one service, `/static` from disk, two domains for two apps on one IP.
- **TLS, caching, limits:** certs, compression, rate limiting and load balancing all live in the proxy, so the app stays dumb about the internet.

## TLS (Transport Layer Security) certificate
A file on your server that says "I am shop.example.com", stamped by a company the browser trusts.

**What is inside**

- **Domain(s):** the names this file is allowed to speak for. A cert for `shop.example.com` is useless for `bank.com`.
- **Public key:** think of it as a padlock you hand out. Anyone can snap it shut on a message, but only the matching key opens it. That matching key is the **private key**, it sits on your server and never leaves. That is why the cert is safe to publish: it has the padlock, not the key.
- **Issued by a CA (Certificate Authority):** the stamping company (Let's Encrypt, DigiCert). Your browser ships with a list of companies it trusts. The CA checked one thing: that you really control that domain, usually by having you place a file on it.
- **Expiry date:** so a cert stolen or forgotten years ago stops working. Let's Encrypt uses 90 days.

**Two things people get wrong**

- **Not a password.** A password is a secret you know. A cert is the opposite: it is public, anyone can read it. It proves you own the domain, not that you know a secret.
- **The CA checks almost nothing.** Not your business, not your identity, not your trustworthiness. Only that you could put a file on that domain.

**Why the stamp (signature) matters**

Encryption is a sealed envelope, and a faker can seal an envelope too. If someone sits between you and the site (the "man in the middle") pretending to be the site, your browser would talk to them in secret and never notice.

What breaks the trick is the stamp: "this file was stamped by Let's Encrypt". The faker can copy the real cert, but cannot open the padlock on it, because they do not have the private key. That test is step 3 below. So: encryption keeps the message secret, the stamp proves who you are talking to.

**How the browser checks it**
1. Server sends the cert.
2. Browser checks the stamp is from a company it trusts, the domain matches, and the cert is not expired.
3. Browser locks a test message with the padlock; only the server can open it, which proves the server owns the private key.
4. Both sides agree on a shared key and encrypt the rest of the conversation.

## Certbot
Manages certificates and redirects: gets and renews TLS certs (Let's Encrypt) and handles the `80 -> 443` redirect. Runs next to Nginx; together they give you "HTTP is always HTTPS".

## The full path of one request
```mermaid
%%{init: {"themeVariables": {"fontSize": "20px"}, "flowchart": {"nodeSpacing": 80, "rankSpacing": 80, "padding": 16}}}%%
flowchart TD
  B["Browser"]
  D["DNS<br/>name to IP"]
  F["AWS security group<br/>allows 80 and 443"]
  I["AWS instance"]
  N["Nginx<br/>reverse proxy"]
  L["App server<br/>localhost:3000"]

  B -->|"requests shop.example.com"| D
  D -->|"resolves to 203.0.113.10"| F
  F -->|"port is open, traffic passes"| I
  I -->|"hands the request to the proxy"| N
  N -->|"forwards to the app"| L
```
Each hop answers one question: *which machine*, *is it allowed*, *who routes it*, *which app*.

## Browser vs server: the two runtimes
The browser is the runtime for the frontend: it downloads HTML/CSS/JS and executes it on the user's machine. The server is the runtime for the backend: it executes code on a machine you control.

## Why backend logic can't live in the frontend
- **Security:** anything shipped to the browser is readable and editable by the user, including secrets, DB credentials and admin rules.
- **API calls:** the browser can call APIs, but it can't be trusted with private keys or privileged identities.
- **Databases:** the DB must never be exposed to the client; only the server talks to it.
- **Compute and persistence:** a tab closes and hardware varies; the server is always on and under your control.
