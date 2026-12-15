# Roadmap for Backend from First Principles

- [ ] High-Level Understanding
- [ ] HTTP Protocol
- [ ] Routing
- [ ] Serialization and Deserialization
- [ ] Authentication and Authorization
- [ ] Validation and Transportation
- [ ] Middleware
- [ ] Request Context
- [ ] Handlers on Controllers
- [ ] CRUD Deep Dive
- [ ] REST Best Practices
- [ ] Databases
- [ ] Business Logic Layer (BLL)
- [ ] Caching
- [ ] Transactional Emails
- [ ] Task Queuing and Scheduling
- [ ] Elasticsearch
- [ ] Error Handling
- [ ] Config Management
- [ ] Logging, Monitoring, and Observability
- [ ] Graceful Shutdown
- [ ] Security
- [ ] Scaling and Performance
- [ ] Concurrency and Parallelism
- [ ] Object Storage and Large Files
- [ ] Realtime Backend Systems
- [ ] Testing and Code Quality
- [ ] 12-Factor App Principles
- [ ] OpenAPI Standard
- [ ] Webhooks
- [ ] DevOps for Backend Engineers

---

## Lesson Dictionary

| Lesson | What It Mainly Covers | Example |
|---|---|---|
| High-Level Understanding | The big picture: client–server model, request/response cycle, and how the backend fits with frontends, databases, and external services. | A browser requests a user profile and the server returns JSON. |
| HTTP Protocol | How HTTP works: methods (GET, POST, PUT, DELETE), status codes, headers, and request/response structure. | `GET /users/123` returns `200 OK` with a JSON body. |
| Routing | Mapping incoming URLs and HTTP methods to the code that handles them. | `POST /orders` is handled by `createOrderHandler`. |
| Serialization and Deserialization | Converting data to a transfer/storage format (JSON, Protobuf) and back again. | Turning a struct into JSON bytes to send over HTTP. |
| Authentication and Authorization | Proving who a user is (login, tokens) and what they are allowed to do (roles, permissions). | JWT login; a regular user is rejected with `403 Forbidden` on an admin route. |
| Validation and Transportation | Checking that incoming data is correct and safe before using it. | Rejecting a signup with an invalid email or missing password. |
| Middleware | Code that runs before or after the main handler to do shared work (logging, auth, CORS). | A logger middleware records each request's path and duration. |
| Request Context | Carrying values (user ID, request ID, trace ID) through the lifecycle of one request. | Passing the authenticated user's ID from middleware to the controller. |
| Handlers and Controllers | Functions that receive a request, call business logic, and return a response. | `GetUserHandler` calls `userService.Get(id)` and returns JSON. |
| CRUD Deep Dive | Create, Read, Update, Delete operations and how to build them properly. | `POST /products`, `GET /products/:id`, `PUT /products/:id`, `DELETE /products/:id`. |
| REST Best Practices | Designing APIs that follow REST conventions: resources, nouns in URLs, idempotency. | Use `DELETE /articles/42` instead of `GET /deleteArticle?id=42`. |
| Databases | Storing and querying data; SQL vs NoSQL, schemas, migrations, indexes. | `SELECT * FROM users WHERE email = ?` with an index on `email`. |
| Business Logic Layer (BLL) | Keeping rules and calculations separate from transport and database code. | A `CalculateOrderTotal` service applies tax and discounts. |
| Caching | Storing frequently used data in fast memory to reduce database load. | Redis cache for product listings with a 5-minute TTL. |
| Transactional Emails | Sending trigger-based emails (welcome, password reset, receipts) reliably. | Sending a password-reset email with a one-time token link. |
| Task Queuing and Scheduling | Running slow jobs in the background and on timers without blocking users. | Generating a PDF report after upload; sending a daily digest at 8 AM. |
| Elasticsearch | Full-text search and analytics over large volumes of data. | Searching products by name with typo tolerance and filters. |
| Error Handling | Catching, logging, and returning errors to clients in a consistent format. | Returning `400 Bad Request` with `{"error": "invalid email"}` instead of crashing. |
| Config Management | Managing settings (DB URL, ports, API keys) outside of code via env vars or config files. | Reading `DATABASE_URL` from `.env` at startup. |
| Logging, Monitoring, and Observability | Recording what happens, measuring health, and tracing requests across services. | Structured JSON logs plus a dashboard showing request rate and error rate. |
| Graceful Shutdown | Letting a running server finish active requests before it exits. | Stopping a web server only after in-flight requests complete. |
| Security | Protecting the API: HTTPS, CORS, rate limiting, input sanitization, secrets management. | Rate-limiting login attempts to prevent brute-force attacks. |
| Scaling and Performance | Handling more load: caching, indexing, load balancing, async processing. | Adding a read replica to offload dashboard queries. |
| Concurrency and Parallelism | Doing many things at once safely: goroutines/threads, locks, race conditions. | Processing 100 image uploads in parallel with a worker pool. |
| Object Storage and Large Files | Storing files (images, videos) outside the database and serving them efficiently. | S3 upload for user avatars with signed URLs. |
| Realtime Backend Systems | Pushing data to clients instantly: WebSockets, SSE, long polling. | A chat app delivers new messages as they arrive. |
| Testing and Code Quality | Unit, integration, and end-to-end tests; linting; keeping the codebase maintainable. | Testing that `createUser` rejects duplicate emails. |
| 12-Factor App Principles | Rules for cloud-native apps: config in env vars, stateless processes, log streams. | Storing credentials in environment variables, never in code. |
| OpenAPI Standard | Describing REST APIs in a machine-readable spec so docs and clients stay in sync. | A `swagger.yaml` file that generates docs and a TypeScript client. |
| Webhooks | Letting your server notify other services when events happen. | Stripe sends a `payment_succeeded` webhook after a charge. |
| DevOps for Backend Engineers | Deploying and operating backends: CI/CD, containers, basic infrastructure. | Building a Docker image and deploying it with GitHub Actions. |
