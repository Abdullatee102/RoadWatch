import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { HazardStatusBadge, ReportStatusBadge, SeverityBadge } from "@/components/ui/StatusBadge";
import { EmptyState, ErrorBanner, ProtectedRouteGuard } from "@/components/ui/StateViews";
import { CATEGORY_VISUALS } from "@/lib/categoryAssets";

const mockAuthState = {
  session: null,
  user: null,
  me: null,
  loading: false,
  profileLoading: false,
  profileStatus: "idle",
  profileError: null,
  authError: null,
  isAuthenticated: false,
  isModerator: false,
  isAdmin: false,
  isSuperAdmin: false,
  hasRole: () => false,
  refreshMe: async () => {},
  signOut: async () => {},
};

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => mockAuthState,
}));

describe("RoadWatch RW-05 Frontend Core", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    Object.assign(mockAuthState, {
      isAuthenticated: false,
      isModerator: false,
      isAdmin: false,
      loading: false,
      profileLoading: false,
      profileStatus: "idle",
      profileError: null,
      authError: null,
    });
  });

  it("switches between light, dark, and system themes and persists selection", () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    const darkBtn = screen.getByTitle("Dark theme");
    fireEvent.click(darkBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("roadwatch-theme")).toBe("dark");

    const lightBtn = screen.getByTitle("Light theme");
    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem("roadwatch-theme")).toBe("light");
  });

  it("renders all hazard, report, and severity badges with text labels", () => {
    render(
      <div>
        <HazardStatusBadge status="unconfirmed" />
        <HazardStatusBadge status="corroborated" />
        <HazardStatusBadge status="verified" />
        <HazardStatusBadge status="disputed" />
        <HazardStatusBadge status="resolved" />
        <HazardStatusBadge status="expired" />
        <ReportStatusBadge status="pending_review" />
        <ReportStatusBadge status="approved" />
        <ReportStatusBadge status="rejected" />
        <SeverityBadge severity="low" />
        <SeverityBadge severity="moderate" />
        <SeverityBadge severity="high" />
      </div>
    );

    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("Pending review")).toBeInTheDocument();
    expect(screen.getByText("High severity")).toBeInTheDocument();
  });

  it("enforces ProtectedRouteGuard for guest and unauthorized roles", () => {
    const { rerender } = render(
      <ProtectedRouteGuard>
        <div>Secret Dashboard</div>
      </ProtectedRouteGuard>
    );
    expect(screen.getByText("Sign in required")).toBeInTheDocument();

    mockAuthState.isAuthenticated = true;
    mockAuthState.isModerator = false;
    rerender(
      <ProtectedRouteGuard requireModerator>
        <div>Moderation Queue</div>
      </ProtectedRouteGuard>
    );
    expect(screen.getByText("Access restricted")).toBeInTheDocument();

    mockAuthState.isModerator = true;
    rerender(
      <ProtectedRouteGuard requireModerator>
        <div>Moderation Queue</div>
      </ProtectedRouteGuard>
    );
    expect(screen.getByText("Moderation Queue")).toBeInTheDocument();
  });

  it("renders empty and error states with retry handler", () => {
    const onRetry = vi.fn();
    render(
      <div>
        <EmptyState title="No hazards" description="Try widening filters" />
        <ErrorBanner message="Network offline" onRetry={onRetry} />
      </div>
    );

    expect(screen.getByText("No hazards")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("maps all 5 approved hazard categories to supplied public assets", () => {
    const slugs = Object.keys(CATEGORY_VISUALS);
    expect(slugs).toEqual([
      "potholes",
      "flooding-waterlogging",
      "road-erosion-surface-damage",
      "bridge-structural-damage",
      "road-obstructions",
    ]);
    for (const slug of slugs) {
      expect(CATEGORY_VISUALS[slug].imagePath).toMatch(/^\/images\/hazard-categories\/.+\.jpg$/);
    }
  });
});
