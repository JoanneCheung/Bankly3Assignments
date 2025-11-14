### Conceptual Exercise

Answer the following questions below:

- What is a JWT?
JWT (JSON Web Token) is an open standard (RFC 7519) for securely transmitting information between parties as a JSON object. It's a compact, URL-safe token format commonly used for authentication and authorization. A JWT consists of three parts separated by dots: header.payload.signature. The header specifies the token type and hashing algorithm, the payload contains claims (statements about the user and metadata), and the signature ensures the token's integrity.

- What is the signature portion of the JWT?  What does it do?
The signature is created by taking the encoded header, encoded payload, a secret key (or private key for asymmetric algorithms), and applying the algorithm specified in the header. For example, with HMAC SHA256:

HMACSHA256(
  base64UrlEncode(header) + "." + base64UrlEncode(payload),
  secret
)

What it does: The signature verifies that the token hasn't been tampered with. When a server receives a JWT, it can recalculate the signature using the same secret and compare it to the received signature. If they match, the token is valid and hasn't been modified. It also proves the sender is who they claim to be (authentication of the token itself).

- If a JWT is intercepted, can the attacker see what's inside the payload?
Yes. JWTs are encoded (Base64URL), not encrypted. Anyone who intercepts a JWT can decode it and read the payload contents. This is why you should never store sensitive information like passwords, credit card numbers, or personal identifiable information directly in a JWT payload. The signature only ensures integrity and authenticity—it doesn't provide confidentiality. This is also why JWTs should be transmitted over HTTPS and why tokens should have short expiration times.

- How can you implement authentication with a JWT?  Describe how it works at a high level.
High-level flow:
Login: User sends credentials (username/password) to the server
Verification: Server validates credentials against the database
Token Generation: If valid, server creates a JWT containing user information (like user ID, roles) and signs it with a secret key
Return Token: Server sends the JWT back to the client
Storage: Client stores the JWT (typically in memory, localStorage, or a cookie)
Subsequent Requests: Client includes the JWT in the Authorization header (Authorization: Bearer <token>) for protected routes
Validation: Server verifies the JWT signature and checks expiration on each request
Access Granted: If valid, server processes the request using the user info from the token payload

Key advantage: The server doesn't need to store session data—it's stateless since all necessary info is in the token itself.

- Compare and contrast unit, integration and end-to-end tests.
Unit Tests:

Test individual functions or components in isolation
Fast to run, easy to debug
Use mocks/stubs for dependencies
Example: Testing a single function that calculates tax

Integration Tests:

Test how multiple components work together
Slower than unit tests, moderate complexity
May use real dependencies or test databases
Example: Testing that a route handler correctly interacts with a database model

End-to-End Tests:

Test the entire application flow from user perspective
Slowest, most complex, but highest confidence
Test through the actual UI/API with real-like environments
Example: Simulating a user logging in, navigating pages, and making a purchase

Contrast: They form a testing pyramid—many unit tests at the base, fewer integration tests in the middle, and fewest e2e tests at the top. Each level increases in scope, execution time, and confidence but decreases in speed and ease of debugging.


- What is a mock? What are some things you would mock?
A mock is a simulated object that mimics the behavior of real dependencies in testing. Mocks allow you to test code in isolation by replacing external dependencies with controlled, predictable substitutes. You can verify that certain methods were called with expected arguments.
Things you would mock:

Database connections: Avoid hitting real databases in unit tests
External APIs: Third-party services (payment processors, weather APIs)
File system operations: Reading/writing files
Email services: SMTP servers for sending emails
Time/Date functions: To test time-dependent logic consistently
Authentication services: OAuth providers
Network requests: HTTP calls to other services

- What is continuous integration?
Continuous Integration (CI) is a development practice where developers frequently merge code changes into a shared repository (often multiple times per day). Each merge triggers an automated build and test process that verifies the changes don't break the application.
Key aspects:

Automated testing runs on every commit/push
Immediate feedback on code quality and bugs
Catches integration issues early
Typically uses tools like GitHub Actions, Jenkins, CircleCI, or Travis CI
Often combined with Continuous Deployment (CD) to automatically deploy passing builds

Benefits: Reduces integration problems, improves code quality, faster bug detection, and enables more confident releases.

- What is an environment variable and what are they used for?
An environment variable is a dynamic value stored in the operating system environment that can be accessed by running processes. They're key-value pairs external to the application code.
Used for:

Secrets: Database passwords, API keys, JWT secrets
Configuration: Database URLs, port numbers, service endpoints
Environment-specific settings: Different values for development, staging, production
Feature flags: Enable/disable features based on environment
Deployment settings: Cloud provider credentials

Why use them: They keep sensitive data out of source control, allow the same codebase to work across different environments, and make configuration changes without code modifications. Typically loaded from .env files (never committed to git) using libraries like dotenv.

- What is TDD? What are some benefits and drawbacks?
TDD (Test-Driven Development) is a development methodology where you write tests before writing the actual code. The cycle is: Red (write failing test) → Green (write minimal code to pass) → Refactor (improve code while keeping tests passing).
Benefits:

Better code design—forces you to think about interfaces and requirements first
Higher test coverage by default
Faster debugging—you know immediately when something breaks
Living documentation—tests describe expected behavior
Confidence in refactoring—tests catch regressions

Drawbacks:

Slower initial development—writing tests first takes time
Learning curve—requires discipline and practice
Can lead to over-testing—testing implementation details rather than behavior
May discourage experimentation—the red-green-refactor cycle can feel rigid
Not always practical—some exploratory or prototype work doesn't fit TDD well

- What is the value of using JSONSchema for validation?
JSONSchema provides a standardized, declarative way to validate JSON data structures.
Value:

Documentation: Schema serves as clear documentation of expected data format
Type safety: Ensures data types, required fields, and constraints are met
Error messages: Provides detailed validation errors pointing to specific issues
Consistency: Same schema can validate data on client and server
Code generation: Tools can generate types/interfaces from schemas
API contracts: Clearly defines what data APIs expect and return
Reduced boilerplate: Eliminates repetitive manual validation code
Language agnostic: Works across different programming languages

Instead of writing custom validation logic, you define the structure once and let the validator do the work.

- What are some ways to decide which code to test?
Strategies for deciding what to test:

Business-critical paths: Code that handles core functionality (payments, user authentication, data processing)
Complex logic: Algorithms, calculations, conditional branches
Bug-prone areas: Code that's been buggy historically
Public APIs/interfaces: Functions that other code depends on
Code that changes frequently: Areas under active development
Risk assessment: High-impact, high-probability failure points
Coverage gaps: Areas with low test coverage
Edge cases: Boundary conditions, null/undefined handling, error states

What NOT to prioritize:

Simple getters/setters
Framework code (already tested by the framework)
Generated code
Trivial glue code
Private implementation details that may change

Rule of thumb: Focus on testing behavior and outcomes rather than implementation details.

- What does `RETURNING` do in SQL? When would you use it?
RETURNING is a PostgreSQL (and some other databases) clause that returns data from rows affected by INSERT, UPDATE, or DELETE statements.
What it does:

INSERT INTO users (name, email) 
VALUES ('Alice', 'alice@example.com')
RETURNING id, created_at;

This inserts a new user and immediately returns the auto-generated ID and timestamp.
When to use it:

After INSERT: Get auto-generated IDs, UUIDs, or timestamps without a separate SELECT
After UPDATE: Retrieve updated values, especially computed columns
After DELETE: Capture data from deleted rows for logging or undo functionality
Performance: Reduces round trips by combining operations
Atomicity: Ensures you get the exact row you modified

Benefit: More efficient than INSERT followed by SELECT and avoids race conditions where another operation might modify data between the two queries.

- What are some differences between Web Sockets and HTTP?
HTTP:

Request-response protocol—client initiates, server responds
Stateless—each request is independent
Unidirectional communication per request
Creates new connection for each request (or uses connection pooling)
Better for traditional CRUD operations, REST APIs
Works with standard web infrastructure (proxies, caching)

WebSockets:

Full-duplex, bidirectional communication channel
Persistent connection—stays open after handshake
Stateful—maintains connection state
Server can push data to client without client requesting
Lower latency for real-time updates
Single TCP connection for ongoing communication
Better for chat apps, live feeds, gaming, collaborative tools

Key difference: HTTP is like sending letters back and forth; WebSockets is like having an ongoing phone call where both parties can speak anytime.

- Did you prefer using Flask over Express? Why or why not (there is no right
  answer here --- we want to see how you think about technology)?
I'd approach this based on the trade-offs I experienced:
I might prefer Flask if:

I value explicit over implicit—Flask's decorator-based routing and minimal magic make it clear what's happening
I'm working in a Python ecosystem—better integration with data science libraries, ML models
I want flexibility—Flask is more "micro" and lets me choose components (SQLAlchemy vs Peewee, Jinja2 vs others)
Simpler mental model—less middleware complexity, straightforward request/response cycle

I might prefer Express if:

I prefer JavaScript everywhere—same language on frontend and backend reduces context switching
NPM ecosystem—massive middleware ecosystem for almost any need
Async by default—Node's event-driven architecture handles concurrent connections well
Modern tooling—easier integration with modern frontend frameworks and build tools
Performance for I/O-bound tasks—Node excels at handling many simultaneous connections

Honest take: Both are excellent for building APIs. Flask feels more comfortable for quick prototypes and scripts, while Express fits naturally into JavaScript-heavy projects. The choice often comes down to team expertise and the broader tech stack rather than one being objectively better.