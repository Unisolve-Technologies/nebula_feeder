import {
  Navigate,
  Route,
  BrowserRouter as Router,
  Routes,
} from "react-router";
import { GuestOnly, RequireAdmin, RequireLevel } from "./components/auth/AdminRoutes";
import RequirePermission from "./components/auth/RequirePermission";
import Toaster from "./components/common/Toaster";
import { ScrollToTop } from "./components/common/ScrollToTop";
import AppLayout from "./layout/AppLayout";
import SignIn from "./pages/AuthPages/SignIn";
import Calendar from "./pages/Calendar";
import BarChart from "./pages/Charts/BarChart";
import LineChart from "./pages/Charts/LineChart";
import FeederGridPage from "./pages/Feeders/FeederGridPage";
import FeederList from "./pages/Feeders/FeederList";
import FormElements from "./pages/Forms/FormElements";
import HostPayoutPage from "./pages/Payouts/HostPayoutPage";
import MaintenancePage from "./pages/Maintenance/MaintenancePage";
import HostDirectoryPage from "./pages/HostDirectory/HostDirectoryPage";
import OtpHistoryPage from "./pages/Otp/OtpHistoryPage";
import UsersPage from "./pages/Users/UsersPage";
import PayoutDetailPage from "./pages/Payouts/PayoutDetailPage";
import PayoutHistoryPage from "./pages/Payouts/PayoutHistoryPage";
import PayoutOverviewPage from "./pages/Payouts/PayoutOverviewPage";
import PerformancePage from "./pages/Payouts/PerformancePage";
import RevenueBonusesPage from "./pages/Revenue/RevenueBonusesPage";
import RevenueOverviewPage from "./pages/Revenue/RevenueOverviewPage";
import RevenuePlansHostsPage from "./pages/Revenue/RevenuePlansHostsPage";
import RevenueTrendsPage from "./pages/Revenue/RevenueTrendsPage";
import CallsPage from "./pages/Calls/CallsPage";
import HostDetailPage from "./pages/Hosts/HostDetailPage";
import HostEditPage from "./pages/Hosts/HostEditPage";
import HostList from "./pages/Hosts/HostList";
import PlanDetailPage from "./pages/Plans/PlanDetailPage";
import PlanFormPage from "./pages/Plans/PlanFormPage";
import PlansList from "./pages/Plans/PlansList";
import PricingPage from "./pages/Pricing/PricingPage";
import AdminProfilePage from "./pages/Profile/AdminProfilePage";
import QueuesPage from "./pages/Queues/QueuesPage";
import ReferenceData from "./pages/Reference/ReferenceData";
import HostBlockDetailPage from "./pages/HostBlocks/HostBlockDetailPage";
import HostBlocksPage from "./pages/HostBlocks/HostBlocksPage";
import ComplaintDetailPage from "./pages/Complaints/ComplaintDetailPage";
import ComplaintsPage from "./pages/Complaints/ComplaintsPage";
import AdminDashboard from "./pages/Dashboard/AdminDashboard";
import ResetDataPage from "./pages/ResetData/ResetDataPage";
import AdminsPage from "./pages/Admins/AdminsPage";
import RolesPage from "./pages/Roles/RolesPage";
import StaffPage from "./pages/Staff/StaffPage";
import Blank from "./pages/OtherPage/Blank";
import NotFound from "./pages/OtherPage/NotFound";
import BasicTables from "./pages/Tables/BasicTables";
import Alerts from "./pages/UiElements/Alerts";
import Avatars from "./pages/UiElements/Avatars";
import Badges from "./pages/UiElements/Badges";
import Buttons from "./pages/UiElements/Buttons";
import Images from "./pages/UiElements/Images";
import Videos from "./pages/UiElements/Videos";
import UserProfiles from "./pages/UserProfiles";

export default function App() {
  return (
    <>
      <Router>
        <ScrollToTop />
        <Toaster />
        <Routes>
          {/* Dashboard Layout */}
          <Route
            element={
              <RequireAdmin>
                <AppLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<AdminDashboard />} />

            {/* Nebula admin screens. The server enforces permissions too. */}
            <Route path="/hosts" element={<RequirePermission permission="hosts.view"><HostList /></RequirePermission>} />
            <Route path="/hosts/:userId" element={<RequirePermission permission="hosts.view"><HostDetailPage /></RequirePermission>} />
            <Route path="/hosts/:userId/edit" element={<HostEditPage />} />
            <Route path="/plans" element={<RequirePermission permission="plans.view"><PlansList /></RequirePermission>} />
            <Route path="/plans/new" element={<PlanFormPage />} />
            <Route path="/plans/:id" element={<RequirePermission permission="plans.view"><PlanDetailPage /></RequirePermission>} />
            <Route path="/plans/:id/edit" element={<PlanFormPage />} />
            <Route path="/host-directory" element={<RequirePermission permission="hosts.view"><HostDirectoryPage /></RequirePermission>} />
            <Route path="/users" element={<RequirePermission permission="users.view"><UsersPage /></RequirePermission>} />
            <Route path="/otp-logs" element={<RequirePermission permission="otp.view"><OtpHistoryPage /></RequirePermission>} />
            <Route path="/complaints" element={<RequirePermission permission="complaints.view"><ComplaintsPage /></RequirePermission>} />
            <Route path="/complaints/:id" element={<RequirePermission permission="complaints.view"><ComplaintDetailPage /></RequirePermission>} />
            <Route path="/host-blocks" element={<RequirePermission permission="blocks.view"><HostBlocksPage /></RequirePermission>} />
            <Route path="/host-blocks/:id" element={<RequirePermission permission="blocks.view"><HostBlockDetailPage /></RequirePermission>} />
            <Route path="/maintenance" element={<RequirePermission permission="maintenance.view"><MaintenancePage /></RequirePermission>} />
            <Route path="/revenue" element={<RequirePermission permission="revenue.view"><RevenueOverviewPage /></RequirePermission>} />
            <Route path="/revenue/trends" element={<RequirePermission permission="revenue.view"><RevenueTrendsPage /></RequirePermission>} />
            <Route path="/revenue/plans-hosts" element={<RequirePermission permission="revenue.view"><RevenuePlansHostsPage /></RequirePermission>} />
            <Route path="/revenue/bonuses" element={<RequirePermission permission="revenue.view"><RevenueBonusesPage /></RequirePermission>} />
            <Route path="/payouts" element={<RequirePermission permission="payouts.view"><PayoutOverviewPage /></RequirePermission>} />
            <Route path="/payouts/performance" element={<RequirePermission permission="payouts.view"><PerformancePage /></RequirePermission>} />
            <Route path="/payouts/history" element={<RequirePermission permission="payouts.view"><PayoutHistoryPage /></RequirePermission>} />
            <Route path="/payouts/:payoutId" element={<RequirePermission permission="payouts.view"><PayoutDetailPage /></RequirePermission>} />
            <Route path="/payouts/hosts/:hostId"element={<RequirePermission permission="payouts.view"><HostPayoutPage /></RequirePermission>} />
            <Route path="/calls" element={<RequirePermission permission="calls.view"><CallsPage /></RequirePermission>} />
            <Route path="/pricing" element={<RequirePermission permission="pricing.view"><PricingPage /></RequirePermission>} />
            <Route path="/reset-data" element={<RequireLevel allow="admins"><ResetDataPage /></RequireLevel>} />
            <Route path="/admins" element={<RequireLevel allow="admins"><AdminsPage /></RequireLevel>} />
            <Route path="/staff" element={<RequireLevel allow="staff"><StaffPage /></RequireLevel>} />
            <Route path="/roles" element={<RequireLevel allow="staff"><RolesPage /></RequireLevel>} />
            <Route path="/queues" element={<RequirePermission permission="queues.view"><QueuesPage /></RequirePermission>} />
            <Route path="/account" element={<AdminProfilePage />} />

            {/* Others Page */}
            <Route path="/profile" element={<UserProfiles />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/blank" element={<Blank />} />

            {/* Reference data (languages, states) */}
            <Route path="/reference" element={<RequirePermission permission="reference.view"><ReferenceData /></RequirePermission>} />

            {/* Feeders */}
            <Route path="/feeders" element={<FeederList />} />
            <Route path="/feeders/grid" element={<FeederGridPage />} />

            {/* Forms */}
            <Route path="/form-elements" element={<FormElements />} />

            {/* Tables */}
            <Route path="/basic-tables" element={<BasicTables />} />

            {/* Ui Elements */}
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/avatars" element={<Avatars />} />
            <Route path="/badge" element={<Badges />} />
            <Route path="/buttons" element={<Buttons />} />
            <Route path="/images" element={<Images />} />
            <Route path="/videos" element={<Videos />} />

            {/* Charts */}
            <Route path="/line-chart" element={<LineChart />} />
            <Route path="/bar-chart" element={<BarChart />} />
          </Route>

          {/* Auth Layout */}
          <Route
            path="/signin"
            element={
              <GuestOnly>
                <SignIn />
              </GuestOnly>
            }
          />
          {/* Admin accounts are created by a super admin; there is no sign-up. */}
          <Route path="/signup" element={<Navigate to="/signin" replace />} />

          {/* Fallback Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </>
  );
}
