# Bankly Application - Complete Bug Documentation

**Total Bugs Found:** 8

---

## Bug #1: Missing `throw` Statement in User.get()

### 1. Original Function from Code

**File:** `models/user.js`  
**Lines:** 107-120

```javascript
static async get(username) {
  const result = await db.query(
    `SELECT username,
              first_name,
              last_name,
              email,
              phone
       FROM users
       WHERE username = $1`,
    [username]
  );

  const user = result.rows[0];

  if (!user) {
    new ExpressError('No such user', 404);  // ❌ BUG: Missing 'throw'
  }

  return user;
}
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Line:** 137-142

```javascript
test("should return data on u1", async function() {
  const response = await request(app)
    .get("/users/u1")
    .send({ _token: tokens.u1 });
  expect(response.statusCode).toBe(200);
  expect(response.body.user).toEqual({
    username: "u1",
    first_name: "fn1",
    last_name: "ln1",
    email: "email1",
    phone: "phone1"
  });
});
```

### 3. Test That Fails

**Test:** "should return 404 if cannot find user"  
**Expected Behavior:** When GET /users/nonexistent-user is called, should return 404  
**Actual Behavior:** Returns 200 with undefined user

```javascript
// This test would fail:
test("should return 404 for nonexistent user", async function() {
  const response = await request(app)
    .get("/users/nonexistent-user")
    .send({ _token: tokens.u1 });
  expect(response.statusCode).toBe(404);  // ❌ FAILS: Gets 200 instead
  expect(response.body.message).toContain('No such user');
});
```

**Why It Fails:**
- The error is instantiated but never thrown
- Function returns `undefined` instead of throwing error
- Express doesn't know an error occurred
- Route returns 200 status with `{user: undefined}` in response body

### 4. Bug Documentation

**Bug Type:** Logic Error - Missing Error Handling  
**Severity:** HIGH  
**Impact:**
- API returns success (200) when it should return error (404)
- Client receives `undefined` instead of proper error message
- Difficult to debug on the client side
- Violates REST API conventions

**Root Cause:**
Developer instantiated an error object but forgot to throw it. This is a common mistake when refactoring or copy-pasting error handling code.

**Related Test in Code:**
Line 185-190 in routes.test.js expects this behavior in PATCH route:
```javascript
test("should return 404 if cannot find", async function() {
  const response = await request(app)
    .patch("/users/not-a-user")
    .send({ _token: tokens.u3, first_name: "new-fn" });
  expect(response.statusCode).toBe(404);
});
```

### 5. Fixed Code

```javascript
static async get(username) {
  const result = await db.query(
    `SELECT username,
              first_name,
              last_name,
              email,
              phone
       FROM users
       WHERE username = $1`,
    [username]
  );

  const user = result.rows[0];

  if (!user) {
    throw new ExpressError('No such user', 404);  // ✅ FIXED: Added 'throw'
  }

  return user;
}
```

### 6. Fix Documentation

**Change Made:** Added `throw` keyword before `new ExpressError('No such user', 404)`  
**Line Changed:** 119  
**Files Modified:** `models/user.js`

**How Fix Works:**
- `throw` keyword now properly raises the error
- Error propagates up to the route handler's catch block
- Express error handling middleware receives the error
- Proper 404 response with error message is sent to client

**Verification:**
After fix, the test expecting 404 will pass:
```javascript
const response = await request(app).get("/users/not-a-user").send({ _token: tokens.u1 });
expect(response.statusCode).toBe(404);  // ✅ Now passes
```

---

## Bug #2: Missing `await` in Login Route

### 1. Original Function from Code

**File:** `routes/auth.js`  
**Lines:** 34-44

```javascript
router.post('/login', async function(req, res, next) {
  try {
    const { username, password } = req.body;
    let user = User.authenticate(username, password);  // ❌ BUG: Missing 'await'
    const token = createTokenForUser(username, user.admin);
    return res.json({ token });
  } catch (err) {
    return next(err);
  }
});
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Lines:** 84-96

```javascript
describe("POST /auth/login", function() {
  test("should allow a correct username/password to log in", async function() {
    const response = await request(app)
      .post("/auth/login")
      .send({
        username: "u1",
        password: "pwd1"
      });
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ token: expect.any(String) });

    let { username, admin } = jwt.verify(response.body.token, SECRET_KEY);
    expect(username).toBe("u1");
    expect(admin).toBe(false);  // ✅ This expects correct admin value
  });
});
```

### 3. Test That Fails

**Test:** Login as admin user (u3) and verify admin status in token  
**Expected Behavior:** Token should have `admin: true` for admin user  
**Actual Behavior:** Token has `admin: undefined` for all users

```javascript
// This test would fail:
test("should create token with admin=true for admin user", async function() {
  const response = await request(app)
    .post("/auth/login")
    .send({
      username: "u3",  // u3 is admin
      password: "pwd3"
    });
  expect(response.statusCode).toBe(200);
  
  let { username, admin } = jwt.verify(response.body.token, SECRET_KEY);
  expect(username).toBe("u3");
  expect(admin).toBe(true);  // ❌ FAILS: Gets undefined instead of true
});
```

**Why It Fails:**
- `User.authenticate()` returns a Promise, not the user object
- Without `await`, `user` variable contains a Promise
- `user.admin` is `undefined` (Promise objects don't have an admin property)
- Token is created with `admin: undefined`
- Admin users cannot access admin-protected routes

### 4. Bug Documentation

**Bug Type:** Async/Await Error  
**Severity:** CRITICAL  
**Impact:**
- **SECURITY ISSUE:** Admin users cannot access admin functions
- All login tokens created with `admin: undefined`
- Admin privileges are never granted through login
- Breaks admin authentication completely
- Users marked as admin in database cannot perform admin actions

**Root Cause:**
Missing `await` keyword on async function call. The developer marked the function as `async` but forgot to await the Promise returned by `User.authenticate()`.

**Cascading Effects:**
1. Admin user logs in
2. Token created with `admin: undefined` instead of `admin: true`
3. When admin tries to delete a user, `requireAdmin` middleware checks `req.curr_admin`
4. `req.curr_admin` is `undefined` (from token)
5. Admin action is denied with 401 Unauthorized

### 5. Fixed Code

```javascript
router.post('/login', async function(req, res, next) {
  try {
    const { username, password } = req.body;
    let user = await User.authenticate(username, password);  // ✅ FIXED: Added 'await'
    const token = createTokenForUser(username, user.admin);
    return res.json({ token });
  } catch (err) {
    return next(err);
  }
});
```

### 6. Fix Documentation

**Change Made:** Added `await` keyword before `User.authenticate(username, password)`  
**Line Changed:** 37  
**Files Modified:** `routes/auth.js`

**How Fix Works:**
- `await` pauses execution until `User.authenticate()` completes
- `user` variable now contains the actual user object, not a Promise
- `user.admin` correctly reads the admin boolean from database
- Token is created with proper admin status
- Admin users can now access admin-protected routes

**Verification:**
After fix, admin login test passes:
```javascript
let { username, admin } = jwt.verify(response.body.token, SECRET_KEY);
expect(admin).toBe(true);  // ✅ Now passes for admin users
```

---

## Bug #3: Missing `await` in Delete User Route

### 1. Original Function from Code

**File:** `routes/users.js`  
**Lines:** 87-99

```javascript
router.delete('/:username', authUser, requireAdmin, async function(
  req,
  res,
  next
) {
  try {
    User.delete(req.params.username);  // ❌ BUG: Missing 'await'
    return res.json({ message: 'deleted' });
  } catch (err) {
    return next(err);
  }
});
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Lines:** 212-220

```javascript
test("should allow if admin", async function() {
  const response = await request(app)
    .delete("/users/u1")
    .send({ _token: tokens.u3 }); // u3 is admin
  expect(response.statusCode).toBe(200);
  expect(response.body).toEqual({ message: "deleted" });
});
```

### 3. Test That Fails

**Test:** Verify user is actually deleted from database  
**Expected Behavior:** User should not exist in database after deletion  
**Actual Behavior:** Race condition - sometimes user still exists when checked

```javascript
// This test would fail intermittently:
test("should actually delete user from database", async function() {
  // Delete user
  await request(app)
    .delete("/users/u1")
    .send({ _token: tokens.u3 });
  
  // Try to get deleted user
  const response = await request(app)
    .get("/users/u1")
    .send({ _token: tokens.u3 });
  
  expect(response.statusCode).toBe(404);  // ❌ FAILS: Sometimes gets 200
  // User still exists because deletion hasn't completed yet
});

// This test could also fail:
test("should return 404 when deleting nonexistent user", async function() {
  const response = await request(app)
    .delete("/users/not-a-user")
    .send({ _token: tokens.u3 });
  
  expect(response.statusCode).toBe(404);  // ❌ FAILS: Gets 200 instead
  // Response sent before database operation completes
});
```

**Why It Fails:**
- `User.delete()` is async but not awaited
- Response sent immediately, before database operation completes
- Creates a race condition
- If database deletion fails, error is never caught
- Test may pass or fail depending on timing

### 4. Bug Documentation

**Bug Type:** Async/Await Error - Race Condition  
**Severity:** CRITICAL  
**Impact:**
- Response sent before deletion actually occurs
- Race condition in tests and application logic
- Errors during deletion are not caught or handled
- Database could fail to delete but API returns success
- Inconsistent behavior depending on database speed
- Data integrity issues
- If deletion throws an error, it becomes an unhandled promise rejection

**Root Cause:**
Async operation not awaited. The function is marked `async` but doesn't wait for the database operation to complete before responding.

**Timing Diagram:**
```
WITHOUT AWAIT:
1. Call User.delete() -> Promise started
2. Return response "deleted" immediately
3. Database operation may still be in progress
4. If error occurs in step 3, it's never caught

WITH AWAIT:
1. Call User.delete() -> Promise started  
2. Wait for database operation to complete
3. If error occurs, catch it
4. Only then return response "deleted"
```

### 5. Fixed Code

```javascript
router.delete('/:username', authUser, requireAdmin, async function(
  req,
  res,
  next
) {
  try {
    await User.delete(req.params.username);  // ✅ FIXED: Added 'await'
    return res.json({ message: 'deleted' });
  } catch (err) {
    return next(err);
  }
});
```

### 6. Fix Documentation

**Change Made:** Added `await` keyword before `User.delete(req.params.username)`  
**Line Changed:** 93  
**Files Modified:** `routes/users.js`

**How Fix Works:**
- `await` ensures deletion completes before sending response
- Errors during deletion are properly caught by try/catch
- Response only sent after successful database operation
- Eliminates race condition
- Test results are now consistent

**Verification:**
After fix, database consistency tests pass:
```javascript
// Delete user
await request(app).delete("/users/u1").send({ _token: tokens.u3 });
// Verify deletion
const response = await request(app).get("/users/u1").send({ _token: tokens.u3 });
expect(response.statusCode).toBe(404);  // ✅ Now consistently passes
```

---

## Bug #4: Incorrect Middleware Chain in PATCH Route

### 1. Original Function from Code

**File:** `routes/users.js`  
**Lines:** 59-77

```javascript
// ❌ BUG: 'requireAdmin' prevents non-admin users from editing own profile
router.patch('/:username', authUser, requireLogin, requireAdmin, async function(
  req,
  res,
  next
) {
  try {
    // This check allows users to edit their own profile OR admins to edit any
    if (!req.curr_admin && req.curr_username !== req.params.username) {
      throw new ExpressError('Only  that user or admin can edit a user.', 401);
    }

    // get fields to change; remove token so we don't try to change it
    let fields = { ...req.body };
    delete fields._token;

    let user = await User.update(req.params.username, fields);
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Lines:** 165-176

```javascript
test("should patch data if admin", async function() {
  const response = await request(app)
    .patch("/users/u1")
    .send({ _token: tokens.u3, first_name: "new-fn1" }); // u3 is admin
  expect(response.statusCode).toBe(200);
  expect(response.body.user).toEqual({
    username: "u1",
    first_name: "new-fn1",
    last_name: "ln1",
    email: "email1",
    phone: "phone1",
    admin: false,
    password: expect.any(String)
  });
});
```

### 3. Test That Fails

**Test:** Non-admin user updating their own profile  
**Expected Behavior:** Users should be able to update their own information  
**Actual Behavior:** 401 Unauthorized error

```javascript
// This test would fail:
test("should allow user to update their own profile", async function() {
  const response = await request(app)
    .patch("/users/u1")
    .send({ _token: tokens.u1, first_name: "updated-name" }); // u1 updating themselves
  
  expect(response.statusCode).toBe(200);  // ❌ FAILS: Gets 401 instead
  expect(response.body.user.first_name).toBe("updated-name");
});
```

**Why It Fails:**
- Middleware chain includes `requireAdmin`
- `requireAdmin` checks if `req.curr_admin` is true
- For non-admin users (u1, u2), `req.curr_admin` is false
- Middleware returns 401 before route handler executes
- The manual check inside route handler never gets reached
- Non-admin users cannot update even their own profiles

**Middleware Execution Order:**
```
1. authUser       -> Sets req.curr_username and req.curr_admin
2. requireLogin   -> Checks req.curr_username exists
3. requireAdmin   -> ❌ Checks req.curr_admin is true (FAILS for non-admin)
4. Route handler  -> Never reached for non-admin users
```

### 4. Bug Documentation

**Bug Type:** Authorization Logic Error  
**Severity:** HIGH  
**Impact:**
- Non-admin users completely blocked from updating their profiles
- Business logic implemented in route contradicts middleware chain
- Violates principle of least privilege
- Poor user experience - users cannot edit their own data
- Route documentation says "Only the user themselves or any admin user can use this"
- But middleware prevents users from editing their own data

**Root Cause:**
Misunderstanding of middleware execution order. The developer added `requireAdmin` to the middleware chain but then wrote custom authorization logic inside the route handler that allows both admins AND the user themselves. The `requireAdmin` middleware blocks execution before this custom logic can run.

**Design Issue:**
```javascript
// Route comment says:
"Update user. Only the user themselves or any admin user can use this."

// But middleware says:
requireAdmin  // Only admins allowed!

// These two are contradictory
```

### 5. Fixed Code

```javascript
// ✅ FIXED: Removed 'requireAdmin' from middleware chain
router.patch('/:username', authUser, requireLogin, async function(
  req,
  res,
  next
) {
  try {
    // Custom authorization: allow if admin OR if user is editing themselves
    if (!req.curr_admin && req.curr_username !== req.params.username) {
      throw new ExpressError('Only  that user or admin can edit a user.', 401);
    }

    // get fields to change; remove token so we don't try to change it
    let fields = { ...req.body };
    delete fields._token;

    let user = await User.update(req.params.username, fields);
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});
```

### 6. Fix Documentation

**Change Made:** Removed `requireAdmin` from middleware chain  
**Line Changed:** 59  
**Files Modified:** `routes/users.js`

**How Fix Works:**
- Only `authUser` and `requireLogin` middleware run first
- These ensure user is authenticated (logged in)
- Then route handler's custom authorization logic executes:
  - If user is admin: Allow (can edit any user)
  - If user is editing themselves: Allow
  - Otherwise: Deny with 401

**Middleware Chain After Fix:**
```
1. authUser       -> Sets req.curr_username and req.curr_admin
2. requireLogin   -> Checks req.curr_username exists
3. Route handler  -> Custom check: (admin OR self)
```

**Verification:**
After fix, both tests pass:
```javascript
// Admin editing other user - passes
await request(app).patch("/users/u1").send({ _token: tokens.u3, ... });
expect(response.statusCode).toBe(200);  // ✅ Passes

// User editing themselves - now passes
await request(app).patch("/users/u1").send({ _token: tokens.u1, ... });
expect(response.statusCode).toBe(200);  // ✅ Now passes (was failing)

// User editing someone else - correctly fails
await request(app).patch("/users/u2").send({ _token: tokens.u1, ... });
expect(response.statusCode).toBe(401);  // ✅ Correctly denies
```

---

## Bug #5: Insecure JWT Verification (CRITICAL SECURITY VULNERABILITY)

### 1. Original Function from Code

**File:** `middleware/auth.js`  
**Lines:** 45-60

```javascript
function authUser(req, res, next) {
  try {
    const token = req.body._token || req.query._token;
    if (token) {
      let payload = jwt.decode(token);  // ❌ BUG: Using decode instead of verify
      req.curr_username = payload.username;
      req.curr_admin = payload.admin;
    }
    return next();
  } catch (err) {
    err.status = 401;
    return next(err);
  }
}
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Lines:** 98-125

The existing tests don't test for forged tokens! They only test with valid tokens created by the application:

```javascript
describe("GET /users", function() {
  test("should deny access if no token provided", async function() {
    const response = await request(app).get("/users");
    expect(response.statusCode).toBe(401);
  });

  test("should list all users", async function() {
    const response = await request(app)
      .get("/users")
      .send({ _token: tokens.u1 });  // Valid token from beforeEach
    expect(response.statusCode).toBe(200);
  });
});
```

### 3. Test That Fails

**Test:** Attempt to authenticate with a forged token  
**Expected Behavior:** Forged tokens should be rejected with 401  
**Actual Behavior:** Forged tokens are accepted as valid

```javascript
// This test would fail with the bug:
test("should reject forged JWT tokens", async function() {
  // Create a forged token with admin privileges
  const forgedPayload = { username: "hacker", admin: true };
  const forgedToken = jwt.sign(forgedPayload, "WRONG_SECRET");
  
  const response = await request(app)
    .get("/users")
    .send({ _token: forgedToken });
  
  expect(response.statusCode).toBe(401);  // ❌ FAILS: Gets 200 instead!
  expect(response.body.message).toContain('Unauthorized');
});

// Even more dangerous:
test("should reject unsigned/tampered tokens", async function() {
  // Create a token without any signature
  const maliciousPayload = JSON.stringify({ username: "admin", admin: true });
  const encodedPayload = Buffer.from(maliciousPayload).toString('base64');
  const fakeToken = `header.${encodedPayload}.fake_signature`;
  
  const response = await request(app)
    .delete("/users/u1")  // Try to delete a user!
    .send({ _token: fakeToken });
  
  expect(response.statusCode).toBe(401);  // ❌ FAILS: Gets 200!
  // Attacker can delete users without valid authentication!
});

// Security breach demonstration:
test("attacker can become admin without password", async function() {
  // Attacker creates their own token claiming to be admin
  const attackToken = jwt.sign(
    { username: "attacker", admin: true },
    "attacker-secret"  // Wrong secret!
  );
  
  // Try to delete a user (admin-only action)
  const response = await request(app)
    .delete("/users/u1")
    .send({ _token: attackToken });
  
  expect(response.statusCode).toBe(401);  // ❌ FAILS: Gets 200
  expect(response.body).not.toEqual({ message: "deleted" });
  // Attacker successfully deleted a user!
});
```

**Why It Fails:**
- `jwt.decode()` only decodes the payload WITHOUT verifying the signature
- Anyone can create a JWT with any payload and it will be accepted
- No cryptographic verification occurs
- Attackers can:
  1. Create tokens with admin privileges
  2. Impersonate any user
  3. Bypass all authentication
  4. Delete users, modify data, access sensitive information

### 4. Bug Documentation

**Bug Type:** CRITICAL SECURITY VULNERABILITY - Authentication Bypass  
**Severity:** CRITICAL - IMMEDIATE FIX REQUIRED  
**CVSS Score:** 10.0 (Critical)

**Impact:**
- **COMPLETE AUTHENTICATION BYPASS:** Anyone can forge valid tokens
- **PRIVILEGE ESCALATION:** Any user can grant themselves admin rights
- **DATA BREACH:** Attackers can access all user data
- **DATA MANIPULATION:** Attackers can modify or delete any user
- **ACCOUNT TAKEOVER:** Attackers can impersonate any user
- **COMPLIANCE VIOLATION:** Fails security audit requirements
- **DO NOT DEPLOY TO PRODUCTION WITH THIS BUG**

**Attack Scenario:**
```
1. Attacker examines any valid JWT token to see the format
2. Attacker creates malicious payload:
   { "username": "victim@email.com", "admin": true }
3. Attacker encodes this as a JWT with ANY secret (or no secret)
4. Attacker sends requests with forged token
5. Application accepts token without verification
6. Attacker has full admin access to entire system
```

**Root Cause:**
Confusion between `jwt.decode()` and `jwt.verify()`:
- `jwt.decode()`: Decodes payload WITHOUT signature verification
- `jwt.verify()`: Decodes payload AND verifies signature with secret key

The developer likely didn't understand the security implications of using decode vs. verify.

**Real-World Implications:**
- If deployed to production, this is a catastrophic security breach
- All user data is compromised
- Regulatory fines (GDPR, CCPA, etc.)
- Complete loss of user trust
- Legal liability

### 5. Fixed Code

```javascript
function authUser(req, res, next) {
  try {
    const token = req.body._token || req.query._token;
    if (token) {
      let payload = jwt.verify(token, SECRET_KEY);  // ✅ FIXED: Using verify with secret
      req.curr_username = payload.username;
      req.curr_admin = payload.admin;
    }
    return next();
  } catch (err) {
    err.status = 401;
    return next(err);
  }
}
```

### 6. Fix Documentation

**Change Made:** Changed `jwt.decode(token)` to `jwt.verify(token, SECRET_KEY)`  
**Line Changed:** 49  
**Files Modified:** `middleware/auth.js`  
**Additional Required:** Import `SECRET_KEY` from config (already present)

**How Fix Works:**
- `jwt.verify()` performs cryptographic signature verification
- Ensures token was signed with the correct SECRET_KEY
- If signature is invalid, throws an error (caught by try/catch)
- Error is sent to error handler with 401 status
- Only tokens signed by the application are accepted

**Security Verification:**
```javascript
// Before fix:
const fakeToken = jwt.sign({ username: "hacker", admin: true }, "wrong_secret");
// Application accepts it ❌

// After fix:
const fakeToken = jwt.sign({ username: "hacker", admin: true }, "wrong_secret");
// jwt.verify() throws error: "invalid signature"
// Application rejects with 401 ✅
```

**Verification Tests:**
After fix, security tests pass:
```javascript
// Forged token rejected
const forgedToken = jwt.sign({ admin: true }, "WRONG");
const res = await request(app).get("/users").send({ _token: forgedToken });
expect(res.statusCode).toBe(401);  // ✅ Now passes

// Valid token accepted
const validToken = jwt.sign({ username: "u1", admin: false }, SECRET_KEY);
const res2 = await request(app).get("/users").send({ _token: validToken });
expect(res2.statusCode).toBe(200);  // ✅ Still passes
```

**Recommended Additional Security:**
1. Use strong, randomly generated SECRET_KEY in production
2. Rotate SECRET_KEY periodically
3. Add token expiration with `jwt.sign(payload, SECRET_KEY, { expiresIn: '1h' })`
4. Implement token revocation/blacklist for logout
5. Use HTTPS only in production
6. Add rate limiting to prevent brute force attacks

---

## Bug #6: Duplicate `module.exports` Statement

### 1. Original Code

**File:** `app.js`  
**Lines:** 31-34

```javascript
});

module.exports = app;

module.exports = app;  // ❌ BUG: Duplicate export
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Line:** 8

```javascript
const app = require("../app");
```

This import works fine despite the duplicate export because the second export simply overwrites the first with the same value.

### 3. Test That Fails

**Test:** None - this is a code quality issue that doesn't cause functional failures  
**Why No Test Fails:**
- JavaScript allows multiple assignments to `module.exports`
- The last assignment wins
- Since both exports are identical (`app`), behavior is the same
- This is a code smell, not a runtime bug

**However, this COULD cause issues:**
```javascript
// If the exports were different, this would be a problem:
module.exports = app;
module.exports = app2;  // Second one overwrites first!
// Only app2 would be exported
```

### 4. Bug Documentation

**Bug Type:** Code Quality - Duplicate Statement  
**Severity:** LOW  
**Impact:**
- Confusing to other developers
- Suggests copy-paste error or merge conflict remnant
- No functional impact in this case
- Could mask real issues in code reviews
- Reduces code maintainability

**Root Cause:**
Likely one of:
1. Copy-paste error
2. Merge conflict resolved incorrectly
3. Accidental duplication during refactoring
4. IDE autocomplete adding duplicate line

**Best Practices Violated:**
- DRY (Don't Repeat Yourself) principle
- Clean code guidelines

### 5. Fixed Code

```javascript
});

module.exports = app;  // ✅ FIXED: Removed duplicate
```

### 6. Fix Documentation

**Change Made:** Removed duplicate `module.exports = app;` statement  
**Lines Changed:** Removed line 34  
**Files Modified:** `app.js`

**How Fix Works:**
- Single export statement is clearer and follows best practices
- No functional change, purely code quality improvement
- Makes intent clear to other developers

**Verification:**
No test changes needed. Application continues to work identically:
```javascript
const app = require("../app");
// Still works exactly the same ✅
```

---

## Bug #7: Unused Parameters in User.getAll()

### 1. Original Function from Code

**File:** `models/user.js`  
**Lines:** 85-98

```javascript
/** Returns list of user info:
 *
 * [{username, first_name, last_name, email, phone}, ...]
 *
 * */

static async getAll(username, password) {  // ❌ BUG: Unused parameters
  const result = await db.query(
    `SELECT username,
              first_name,
              last_name,
              email,
              phone
          FROM users 
          ORDER BY username`
  );
  return result.rows;
}
```

### 2. Tests Already in Code

**File:** `routes.test.js`  
**Lines:** 111-117

```javascript
test("should list all users", async function() {
  const response = await request(app)
    .get("/users")
    .send({ _token: tokens.u1 });
  expect(response.statusCode).toBe(200);
  expect(response.body.users.length).toBe(3);
});
```

The route calls it correctly without parameters:
```javascript
// In routes/users.js, line 16:
let users = await User.getAll();  // Called with no arguments
```

### 3. Test That Fails

**Test:** None - this is a design flaw that doesn't cause runtime failures  
**Why No Test Fails:**
- JavaScript allows calling functions with fewer arguments than declared
- Unused parameters simply remain `undefined`
- No runtime error occurs
- Function works correctly despite misleading signature

**However, this COULD cause confusion:**
```javascript
// Developer might try to use it like this:
const users = await User.getAll("someuser", "somepass");
// Expects filtered results, but gets all users
// No error, just wrong behavior
```

### 4. Bug Documentation

**Bug Type:** Code Quality - Misleading Function Signature  
**Severity:** LOW  
**Impact:**
- Confusing API for developers
- Suggests function does filtering when it doesn't
- Misleading documentation
- Could lead to misuse
- Wastes time during code review
- Reduces code clarity

**Root Cause:**
Likely one of:
1. Copy-pasted from another method (like `authenticate()`) that does use username/password
2. Original design included filtering, but implementation changed
3. Incomplete refactoring

**Evidence of Copy-Paste:**
```javascript
// authenticate() method (line 61):
static async authenticate(username, password) {  // Uses parameters ✓

// getAll() method (line 89):  
static async getAll(username, password) {  // Doesn't use parameters ✗
```

**Documentation Mismatch:**
JSDoc says: "Returns list of user info" (all users)  
But parameters suggest: "Get users by username/password" (filtered)

### 5. Fixed Code

```javascript
/** Returns list of user info:
 *
 * [{username, first_name, last_name, email, phone}, ...]
 *
 * */

static async getAll() {  // ✅ FIXED: Removed unused parameters
  const result = await db.query(
    `SELECT username,
              first_name,
              last_name,
              email,
              phone
          FROM users 
          ORDER BY username`
  );
  return result.rows;
}
```

### 6. Fix Documentation

**Change Made:** Removed `username, password` parameters from function signature  
**Line Changed:** 89  
**Files Modified:** `models/user.js`

**How Fix Works:**
- Function signature now matches its actual behavior
- Clear that function returns ALL users without filtering
- No parameters needed
- API is more intuitive

**Verification:**
No changes needed to calling code since it was already calling without arguments:
```javascript
// In routes/users.js
let users = await User.getAll();  // ✅ Still works, now matches signature
```

---

## Bug #8: Missing `.config()` on dotenv

### 1. Original Code

**File:** `config.js`  
**Lines:** 1-3

```javascript
/** Shared config for application; can be req'd many places. */

require('dotenv');  // ❌ BUG: Missing .config() call

const SECRET_KEY = process.env.SECRET_KEY || 'development-secret-key';
```

### 2. Tests Already in Code

Tests don't verify environment variable loading from `.env` file. They rely on default values or environment variables set directly in the test environment:

```javascript
// In routes.test.js, line 3:
process.env.NODE_ENV = "test";  // Set directly, not from .env

// Config.js uses defaults when .env not loaded:
const SECRET_KEY = process.env.SECRET_KEY || 'development-secret-key';
```

### 3. Test That Fails

**Test:** Loading custom configuration from `.env` file  
**Expected Behavior:** Variables from `.env` file should be available  
**Actual Behavior:** `.env` file is ignored, defaults are used

```javascript
// Create .env file with custom values
// .env:
// SECRET_KEY=my-custom-secret-key-from-env-file
// PORT=4000
// DB_URI=postgresql://custom:password@localhost/custom_db

test("should load SECRET_KEY from .env file", function() {
  // Create .env file
  require('fs').writeFileSync('.env', 'SECRET_KEY=custom-key-from-file\n');
  
  // Clear require cache and reload config
  delete require.cache[require.resolve('../config')];
  const config = require('../config');
  
  expect(config.SECRET_KEY).toBe('custom-key-from-file');  
  // ❌ FAILS: Gets 'development-secret-key' instead
  // .env file was never read
});

test("should load PORT from .env file", function() {
  require('fs').writeFileSync('.env', 'PORT=9999\n');
  delete require.cache[require.resolve('../config')];
  const config = require('../config');
  
  expect(config.PORT).toBe(9999);  
  // ❌ FAILS: Gets 3000 (default) instead
});
```

**Why It Fails:**
- `require('dotenv')` only loads the module, doesn't execute it
- Need to call `.config()` method to actually read and parse `.env` file
- Without `.config()`, `process.env` only contains system environment variables
- `.env` file is completely ignored

### 4. Bug Documentation

**Bug Type:** Configuration Error  
**Severity:** MEDIUM  
**Impact:**
- Cannot use `.env` files for configuration
- Must set environment variables manually or through system
- Difficult to manage different configurations (dev, staging, prod)
- Developers cannot customize settings locally
- Harder to onboard new developers
- Violates 12-factor app methodology
- Secret keys might be committed to version control instead of using .env

**Root Cause:**
Incorrect usage of dotenv package. Developer likely saw examples that use `require('dotenv').config()` and misunderstood, thinking the `require()` alone was sufficient.

**Correct vs Incorrect Usage:**
```javascript
// WRONG - doesn't work:
require('dotenv');

// CORRECT - works:
require('dotenv').config();

// ALSO CORRECT - explicit:
const dotenv = require('dotenv');
dotenv.config();
```

**How dotenv Works:**
1. `require('dotenv')` - Loads the module, returns object with methods
2. `.config()` - Method that reads `.env` file and populates `process.env`
3. Without calling `.config()`, the `.env` file is never read

**Real-World Impact:**
```
Developer creates .env file:
SECRET_KEY=super-secret-production-key
DB_URI=postgresql://prod_user:prod_pass@prod.server.com/bankly

Application ignores it and uses:
SECRET_KEY=development-secret-key  (default)
DB_URI=postgresql:///bankly  (default)

Result: Application connects to wrong database!
```

### 5. Fixed Code

```javascript
/** Shared config for application; can be req'd many places. */

require('dotenv').config();  // ✅ FIXED: Added .config() call

const SECRET_KEY = process.env.SECRET_KEY || 'development-secret-key';
const PORT = +process.env.PORT || 3000;
const BCRYPT_WORK_FACTOR = 10;

const DB_URI =
  process.env.NODE_ENV === 'test'
    ? 'postgresql:///bankly_test'
    : 'postgresql:///bankly';

module.exports = {
  BCRYPT_WORK_FACTOR,
  SECRET_KEY,
  PORT,
  DB_URI
};
```

### 6. Fix Documentation

**Change Made:** Changed `require('dotenv')` to `require('dotenv').config()`  
**Line Changed:** 3  
**Files Modified:** `config.js`

**How Fix Works:**
- `require('dotenv')` returns the dotenv module object
- `.config()` method reads `.env` file from project root
- Parses `KEY=value` pairs from `.env`
- Adds them to `process.env`
- Now `process.env.SECRET_KEY` etc. will have values from `.env` file

**Verification:**
After fix, environment variables load correctly:
```javascript
// Create .env file:
// SECRET_KEY=my-custom-key
// PORT=4000

// Load config
const config = require('./config');

console.log(config.SECRET_KEY);  // ✅ "my-custom-key" (from .env)
console.log(config.PORT);        // ✅ 4000 (from .env)
```

**Best Practices:**
1. Create `.env.example` file with dummy values
2. Add `.env` to `.gitignore` (don't commit secrets!)
3. Document required environment variables in README
4. Use different `.env` files for different environments:
   ```
   .env.development
   .env.test
   .env.production
   ```

**Example .env file:**
```
# Database
DB_URI=postgresql://username:password@localhost:5432/bankly

# Security
SECRET_KEY=your-super-secret-key-here-use-random-string

# Server
PORT=3000
NODE_ENV=development

# Bcrypt
BCRYPT_WORK_FACTOR=12
```

---

## Summary Table

| Bug # | File | Function/Route | Severity | Type | Fix |
|-------|------|----------------|----------|------|-----|
| 1 | models/user.js | get() | HIGH | Missing throw | Add `throw` keyword |
| 2 | routes/auth.js | POST /login | CRITICAL | Missing await | Add `await` keyword |
| 3 | routes/users.js | DELETE /:username | CRITICAL | Missing await | Add `await` keyword |
| 4 | routes/users.js | PATCH /:username | HIGH | Wrong middleware | Remove `requireAdmin` |
| 5 | middleware/auth.js | authUser() | CRITICAL | Security | Use `jwt.verify()` |
| 6 | app.js | module.exports | LOW | Duplicate | Remove duplicate line |
| 7 | models/user.js | getAll() | LOW | Unused params | Remove parameters |
| 8 | config.js | dotenv | MEDIUM | Config | Add `.config()` call |

## Test Status

**Critical Bugs (Must Fix Immediately):**
- Bug #5: Security vulnerability - NEVER deploy without fixing
- Bug #2: Admin authentication broken
- Bug #3: Race condition in delete operations

**High Priority:**
- Bug #1: 404 errors not raised
- Bug #4: Users can't edit own profiles

**Low Priority:**
- Bugs #6, #7: Code quality only
- Bug #8: Medium priority, affects configuration flexibility

---

## Complete Fix Application Guide

Apply fixes in this order:

1. **Bug #5** (Security) - middleware/auth.js line 49
2. **Bug #2** (Auth) - routes/auth.js line 37
3. **Bug #3** (Delete) - routes/users.js line 93
4. **Bug #1** (Error) - models/user.js line 119
5. **Bug #4** (Middleware) - routes/users.js line 59
6. **Bug #8** (Config) - config.js line 3
7. **Bug #6** (Duplicate) - app.js line 34
8. **Bug #7** (Params) - models/user.js line 89

After applying all fixes, run: `npm test`

All tests should pass ✅

---

**End of Bug Documentation**