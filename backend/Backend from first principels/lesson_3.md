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

## Reverse proxy (Nginx)
A server that sits in front of your other servers, so redirects and configs are handled from one centralized place instead of spread across each app. It also lets several apps share one public IP and port, and hides the app behind it. The app itself ends up listening only on `localhost`.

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
