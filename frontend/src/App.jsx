
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate
} from "react-router-dom";
import api from "./api";

const AuthContext = createContext(null);

const useAuth = () => useContext(AuthContext);

// ---------------- AUTH PROVIDER ----------------

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("hospital_token");

    if (!token) {
      setLoading(false);
      return;
    }

    api.get("/users/me")
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem("hospital_token"))
      .finally(() => setLoading(false));
  }, []);

  const login = (token, nextUser) => {
    localStorage.setItem("hospital_token", token);
    setUser(nextUser);
  };

  const logout = () => {
    localStorage.removeItem("hospital_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ---------------- MAIN LAYOUT ----------------

function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <>
      <header>
        <Link className="brand" to="/">CarePoint</Link>

        <nav>
          {user ? (
            <>
              <span>{user.name} · {user.role}</span>
              <button className="small secondary" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <Link to="/roles">Login / Register</Link>
          )}
        </nav>
      </header>

      <main>{children}</main>

      <footer>CarePoint Hospital · Secure access demo</footer>
    </>
  );
}

// ---------------- HOME PAGE ----------------

function Home() {
  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">CARE THAT CONNECTS</p>
        <h1>Healthcare access, made simpler.</h1>
        <p>
          A secure portal for patients, doctors and receptionists
          to access the right tools for their role.
        </p>
        <Link className="button" to="/roles">Get started</Link>
      </div>

      <div className="hero-art">
        <img
          src="https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=900&q=85"
          alt="Modern hospital building"
        />
        <div className="hero-art-overlay">
          <h2>Your health.<br />Our priority.</h2>
          <p>One connected care team.</p>
        </div>
      </div>
    </section>
  );
}

// ---------------- ROLE SELECTION ----------------

function Roles() {
  return (
    <section className="narrow">
      <p className="eyebrow">WELCOME TO CAREPOINT</p>
      <h1>Choose your role</h1>
      <p className="muted">
        Continue to sign in or create an account.
      </p>

      <div className="role-grid">
        {["patient", "doctor", "receptionist"].map((role) => (
          <Link
            key={role}
            className="role-card"
            to={`/auth/${role}`}
          >
            <div className="role-icon">
              {role === "patient" ? "♡" :
                role === "doctor" ? "⚕" : "▣"}
            </div>

            <h2>
              {role[0].toUpperCase() + role.slice(1)}
            </h2>

            <span>Continue →</span>
          </Link>
        ))}
      </div>

      <p className="hint">
        Doctor and receptionist registrations require administrator approval.
      </p>
    </section>
  );
}

// ---------------- AUTHENTICATION PAGE ----------------

function AuthPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const role = window.location.pathname.split("/").pop();

  const [mode, setMode] = useState("login");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: ""
  });

  // Backend challenge and MSG91 request ID are different values.
  const [challenge, setChallenge] = useState("");
  const [msg91ReqId, setMsg91ReqId] = useState("");

  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [widgetReady, setWidgetReady] = useState(false);

  // ---------------- LOAD MSG91 WIDGET ----------------

  useEffect(() => {
    let disposed = false;
    let script;

    api.get("/auth/otp-config")
      .then(({ data }) => {
        if (disposed) return;

        script = document.createElement("script");

        script.src = "https://verify.msg91.com/otp-provider.js";
        script.async = true;

        script.onload = () => {
          if (disposed) return;

          if (typeof window.initSendOTP !== "function") {
            setError(
              "MSG91 phone verification could not be initialized."
            );
            return;
          }

          window.initSendOTP({
            widgetId: data.widgetId,
            tokenAuth: data.tokenAuth,
            exposeMethods: true,

            success: () => {
              setError("");
            },

            failure: (err) => {
              console.error("MSG91 widget error:", err);
              setError(
                "MSG91 could not complete phone verification. Please try again."
              );
            }
          });

          setWidgetReady(true);
        };

        script.onerror = () => {
          setError(
            "Could not load the MSG91 phone verification service."
          );
        };

        document.body.appendChild(script);
      })
      .catch((err) => {
        console.error("MSG91 configuration error:", err);

        setError(
          err.response?.data?.message ||
          "Phone verification is not configured on the server."
        );
      });

    return () => {
      disposed = true;

      if (script) {
        script.remove();
      }
    };
  }, []);

  // ---------------- FORM INPUT ----------------

  const update = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // ---------------- REGISTER / SEND OTP ----------------

  const submit = async (e) => {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (mode === "signup") {
        const r = await api.post("/auth/register", {
          ...form,
          role
        });

        setMessage(r.data.message);
        setMode("login");
      } else {
        if (
          !widgetReady ||
          typeof window.verifyOtp !== "function"
        ) {
          throw new Error(
            "MSG91 phone verification is still loading. Please try again."
          );
        }

        const enteredPhone = form.phone.replace(/\D/g, "");
        const phone = enteredPhone.length === 10
          ? `91${enteredPhone}`
          : enteredPhone;

        if (!phone) {
          throw new Error("Please enter a valid phone number.");
        }

        // Ask backend to create the login challenge.
        const r = await api.post("/auth/login", {
          phone,
          role
        });

        if (typeof r.data.requestId !== "string" || !r.data.requestId.trim()) {
          throw new Error(
            "The server did not return an OTP request ID. Please try again."
          );
        }

        // The backend sends the OTP to the account phone and binds this ID to the challenge.
        setMsg91ReqId(r.data.requestId);
        setChallenge(r.data.challenge);
        setMessage(r.data.message);
      }
    } catch (err) {
      console.error("Authentication error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Request failed. Check that the API is running."
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------- VERIFY OTP ----------------

  const verify = async (e) => {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (typeof window.verifyOtp !== "function") {
        throw new Error(
          "MSG91 phone verification is not ready."
        );
      }

      if (!msg91ReqId) {
        throw new Error(
          "MSG91 request ID is missing. Please send OTP again."
        );
      }

      if (!/^\d{6}$/.test(otp.trim())) {
        throw new Error("Please enter the 6-digit OTP.");
      }

      // Verify using the request ID bound to the backend login challenge.
      const accessToken = await new Promise((resolve, reject) => {
        window.verifyOtp(
          otp.trim(),

          (data) => {
            const candidates = [
              data?.accessToken,
              data?.access_token,
              data?.["access-token"],
              data?.token,

              data?.data?.accessToken,
              data?.data?.access_token,
              data?.data?.["access-token"],
              data?.data?.token,
              typeof data?.message === "string" && data.message.startsWith("eyJ")
                ? data.message
                : null,
              typeof data?.data?.message === "string" && data.data.message.startsWith("eyJ")
                ? data.data.message
                : null
            ];

            const token = candidates.find(
              (value) =>
                typeof value === "string" &&
                value.trim()
            );

            if (token) {
              resolve(token);
            } else {
              reject(
                new Error(
                  "MSG91 did not return a verification access token."
                )
              );
            }
          },

          (err) => {
            console.error("MSG91 OTP verification error:", err);
            reject(err);
          },

          msg91ReqId
        );
      });

      // Send the MSG91 access token to your backend.
      const r = await api.post("/auth/verify-otp", {
        challenge,
        accessToken
      });

      // Create hospital application login session.
      login(r.data.token, r.data.user);

      navigate(`/${r.data.user.role}`);

    } catch (err) {
      console.error("OTP verification error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "OTP verification failed."
      );
    } finally {
      setBusy(false);
    }
  };

  // ---------------- AUTH PAGE UI ----------------

  return (
    <section className="auth-card">
      <Link to="/roles" className="back">
        ← All roles
      </Link>

      <p className="eyebrow">
        {role.toUpperCase()} PORTAL
      </p>

      <h1>
        {challenge
          ? "Verify your phone"
          : mode === "login"
            ? "Welcome back"
            : "Create account"}
      </h1>

      {challenge ? (
        <form onSubmit={verify}>
          <p className="muted">
            Enter the code sent to {form.phone}.
            It will be verified securely by MSG91.
          </p>

          <label>
            One-time password

            <input
              value={otp}
              onChange={(e) =>
                setOtp(
                  e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6)
                )
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              placeholder="Enter your 6-digit code"
            />
          </label>

          <button disabled={busy}>
            {busy ? "Verifying..." : "Verify and continue"}
          </button>
        </form>
      ) : (
        <form onSubmit={submit}>
          {mode === "signup" && (
            <>
              <label>
                Full name

                <input
                  name="name"
                  value={form.name}
                  onChange={update}
                  required
                  placeholder="Your full name"
                />
              </label>

              <label>
                Email address

                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={update}
                  required
                  placeholder="you@example.com"
                />
              </label>

              <label>
                Password

                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={update}
                  minLength="8"
                  required
                  placeholder="At least 8 characters"
                />
              </label>
            </>
          )}

          <label>
            Phone number

            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={update}
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="10-digit Indian number or country code + number"
            />
          </label>
          <p className="hint">
            Ten-digit Indian mobile numbers are sent with the +91 country code.
          </p>

          <button
            disabled={
              busy ||
              (mode === "login" && !widgetReady)
            }
          >
            {busy
              ? "Please wait..."
              : mode === "login"
                ? "Send OTP"
                : "Create account"}
          </button>
        </form>
      )}

      {message && (
        <p className="success">{message}</p>
      )}

      {error && (
        <p className="error">{error}</p>
      )}

      {!challenge && (
        <p className="switch">
          {mode === "login"
            ? "New here?"
            : "Already registered?"}

          <button
            type="button"
            className="text-button"
            onClick={() => {
              setMode(
                mode === "login" ? "signup" : "login"
              );

              setMessage("");
              setError("");
            }}
          >
            {mode === "login"
              ? "Create an account"
              : "Sign in"}
          </button>
        </p>
      )}
    </section>
  );
}

// ---------------- PROTECTED ROUTES ----------------

function Protected({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="center">Loading account...</p>;
  }

  if (!user) {
    return <Navigate to="/roles" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return children;
}

// ---------------- DASHBOARD ----------------

function Dashboard({ role }) {
  const { user } = useAuth();

  const titles = {
    patient: "Patient Dashboard",
    doctor: "Doctor Dashboard",
    receptionist: "Receptionist Dashboard"
  };

  const descriptions = {
    patient:
      "Your patient portal is ready. This is where appointment and personal health features can be added.",

    doctor:
      "Your doctor workspace is ready. Add schedules, patient queues and clinical workflows here.",

    receptionist:
      "Your reception workspace is ready. Add patient registration and appointment coordination here."
  };

  return (
    <section className="dashboard">
      <p className="eyebrow">SECURE WORKSPACE</p>

      <h1>{titles[role]}</h1>

      <div className="welcome">
        <div className="avatar">
          {user.name[0].toUpperCase()}
        </div>

        <div>
          <h2>Hello, {user.name}</h2>
          <p>{user.phone}</p>
        </div>

        <span className="status">Active account</span>
      </div>

      <div className="feature">
        <h2>Welcome to your portal</h2>

        <p>{descriptions[role]}</p>

        <p className="muted">
          Authenticated role: <b>{user.role}</b>
        </p>
      </div>
    </section>
  );
}

// ---------------- MAIN APP ----------------

function App() {
  return (
    <AuthProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/roles" element={<Roles />} />

          <Route
            path="/auth/:role"
            element={<AuthPage />}
          />

          <Route
            path="/patient"
            element={
              <Protected role="patient">
                <Dashboard role="patient" />
              </Protected>
            }
          />

          <Route
            path="/doctor"
            element={
              <Protected role="doctor">
                <Dashboard role="doctor" />
              </Protected>
            }
          />

          <Route
            path="/receptionist"
            element={
              <Protected role="receptionist">
                <Dashboard role="receptionist" />
              </Protected>
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </Layout>
    </AuthProvider>
  );
}

export default App;
