import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css'; // REQUIRED

import Login from './components/login/login';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Store from './components/store/Store';
import Procurements from './components/procurements/Procurements';
import Program from './components/program/Program';
import AccountsAndFinance from './components/accounts_and_finance/AccountsAndFinance';
import AdminDashboard from './components/admin/dashboard/doughnut_charts/AdminDashboard';
import CreateUser from './components/admin/user/CreateUser';
import UpdateUser from './components/admin/user/UpdateUser';
import UserList from './components/admin/user/UserList';
import SoftwareAssignments from './components/admin/software_assignments';
import MyApps from './components/my_apps';
import PermissionRolesList from './components/admin/permission_roles/list';
import PermissionRoleForm from './components/admin/permission_roles/form';
import ApiKeysList from './components/admin/api_keys/list';
import ProtectedRoute, { ProtectedRoutes } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NavigationHistoryProvider } from './context/NavigationHistoryContext';
import { OfflineProvider } from './context/OfflineContext';
import { SummaryProvider } from './context/SummaryContext';
import { InKindItemsProvider } from './context/InKindItemsContext';
import { NotificationProvider } from './context/NotificationContext';
import Sidebar from './components/common/Sidebar/Sidebar';
import UserView from './components/admin/user/UserView';
import UserPerformance from './components/admin/user/UserPerformance';
import ProfileRedirect from './components/profile/ProfileRedirect';
import ApplicationReportsList from './components/program/applications_report/application_reports_list';
import CreateApplicationReport from './components/program/applications_report/create_application_report';
import UpdateApplicationReport from './components/program/applications_report/update_application_report';
import ViewApplicationReport from './components/program/applications_report/view_application_report';
import SubprogramsList from './components/program/subprograms/list';
import AddSubprogram from './components/program/subprograms/add';
import UpdateSubprogram from './components/program/subprograms/update';
import ViewSubprogram from './components/program/subprograms/view';
import ProgramsList from './components/program/programs/list';
import AddProgram from './components/program/programs/add';
import UpdateProgram from './components/program/programs/update';
import ViewProgram from './components/program/programs/view';
import DreamSchoolsList from './components/program/dream_schools/list';
import AddDreamSchool from './components/program/dream_schools/add';
import UpdateDreamSchool from './components/program/dream_schools/update';
import ViewDreamSchool from './components/program/dream_schools/view';
import DreamSchoolReportsList from './components/program/dream_school_reports/list';
import AddDreamSchoolReport from './components/program/dream_school_reports/add';
import EditDreamSchoolReport from './components/program/dream_school_reports/edit';
import ViewDreamSchoolReport from './components/program/dream_school_reports/view';
import AasCollectionCentersReportsList from './components/program/aas_collection_centers_reports/list';
import AddAasCollectionCentersReport from './components/program/aas_collection_centers_reports/add';
import UpdateAasCollectionCentersReport from './components/program/aas_collection_centers_reports/update';
import ViewAasCollectionCentersReport from './components/program/aas_collection_centers_reports/view';
import AlHasanainClgList from './components/program/al_hasanain_clg/list';
import AddAlHasanainClg from './components/program/al_hasanain_clg/add';
import UpdateAlHasanainClg from './components/program/al_hasanain_clg/update';
import ViewAlHasanainClg from './components/program/al_hasanain_clg/view';
import AddRationReport from './components/program/ration_report/add';
import RationReportList from './components/program/ration_report/list';
import ViewRationReport from './components/program/ration_report/view';
import UpdateRationReport from './components/program/ration_report/update';
import AddMarriageGiftsReport from './components/program/marriage_gifts/reports/add';
import MarriageGiftsList from './components/program/marriage_gifts/reports/list';
import UpdateMarriageGiftsReport from './components/program/marriage_gifts/reports/update';
import ViewMarriageGiftsReport from './components/program/marriage_gifts/reports/view';
import AddFinancialAssistanceReport from './components/program/financial_assistance/reports/add';
import FinancialAssistanceList from './components/program/financial_assistance/reports/list';
import UpdateFinancialAssistanceReport from './components/program/financial_assistance/reports/update';
import ViewFinancialAssistanceReport from './components/program/financial_assistance/reports/view';
import AddSewingMachineReport from './components/program/sewing_machine/reports/add';
import SewingMachineList from './components/program/sewing_machine/reports/list';
import UpdateSewingMachineReport from './components/program/sewing_machine/reports/update';
import ViewSewingMachineReport from './components/program/sewing_machine/reports/view';
import AddWheelChairOrCrutchesReport from './components/program/wheel_chair_or_crutches/reports/add';
import WheelChairOrCrutchesList from './components/program/wheel_chair_or_crutches/reports/list';
import UpdateWheelChairOrCrutchesReport from './components/program/wheel_chair_or_crutches/reports/update';
import ViewWheelChairOrCrutchesReport from './components/program/wheel_chair_or_crutches/reports/view';
import AddHealthReport from './components/program/health/reports/add';
import HealthReportsList from './components/program/health/reports/list';
import UpdateHealthReport from './components/program/health/reports/update';
import ViewHealthReport from './components/program/health/reports/view';
import AddWaterReport from './components/program/water/reports/add';
import WaterReportsList from './components/program/water/reports/list';
import UpdateWaterReport from './components/program/water/reports/update';
import ViewWaterReport from './components/program/water/reports/view';
import AddKasbReport from './components/program/kasb/reports/add';
import KasbReportsList from './components/program/kasb/reports/list';
import UpdateKasbReport from './components/program/kasb/reports/update';
import ViewKasbReport from './components/program/kasb/reports/view';
import AddKasbTrainingReport from './components/program/kasb_training/reports/add/AddKasbTrainingReport';
import ListKasbTrainingReports from './components/program/kasb_training/reports/list/ListKasbTrainingReports';
import UpdateKasbTrainingReport from './components/program/kasb_training/reports/update/UpdateKasbTrainingReport';
import ViewKasbTrainingReport from './components/program/kasb_training/reports/view/ViewKasbTrainingReport';
import AddEducationReport from './components/program/education/reports/add';
import ListEducationReports from './components/program/education/reports/list';
import UpdateEducationReport from './components/program/education/reports/update';
import ViewEducationReport from './components/program/education/reports/view';
// Tree Plantation Report Components
import AddTreePlantationReport from './components/program/tree_plantation/reports/add';
import TreePlantationReportsList from './components/program/tree_plantation/reports/list';
import UpdateTreePlantationReport from './components/program/tree_plantation/reports/update';
import ViewTreePlantationReport from './components/program/tree_plantation/reports/view';
// Area Ration Report Components
import AddAreaRationReport from './components/program/area_ration/reports/add';
import AreaRationReportsList from './components/program/area_ration/reports/list';
import UpdateAreaRationReport from './components/program/area_ration/reports/update';
import ViewAreaRationReport from './components/program/area_ration/reports/view';
// Store Report Components
import AddStoreReport from './components/store/reports/add';
import StoreReportsList from './components/store/reports/list';
import UpdateStoreReport from './components/store/reports/update';
import ViewStoreReport from './components/store/reports/view';
import AddProcurementReport from './components/procurements/reports/add';
import ProcurementReportsList from './components/procurements/reports/list';
import UpdateProcurementReport from './components/procurements/reports/update';
import ViewProcurementReport from './components/procurements/reports/view';
// Accounts & Finance Report Components
import AddAccountsAndFinanceReport from './components/accounts_and_finance/reports/add';
import AccountsAndFinanceReportsList from './components/accounts_and_finance/reports/list';
import UpdateAccountsAndFinanceReport from './components/accounts_and_finance/reports/update';
import ViewAccountsAndFinanceReport from './components/accounts_and_finance/reports/view';
import './App.css';
import TargetsList from './components/program/targets/reports/list';
import AddTarget from './components/program/targets/reports/add';
import UpdateTarget from './components/program/targets/reports/update';
import ViewTarget from './components/program/targets/reports/view';
import AdminApplicationsList from './components/admin/hr/career/applications/list/index';
import AdminApplicationView from './components/admin/hr/career/applications/view/index';
import JobsList from './components/admin/hr/careers/jobs/list/index';
import AddJob from './components/admin/hr/careers/jobs/add/index';
import ViewJob from './components/admin/hr/careers/jobs/view/index';
import ResumeCollectionList from './components/admin/hr/resume_collection/list';
import ResumeCollectionAdd from './components/admin/hr/resume_collection/add';
import ResumeCollectionView from './components/admin/hr/resume_collection/view';
import { OnlineDonationsList, ViewOnlineDonation, UpdateOnlineDonation } from './components/dms/donations/online_donations/index';
import PendingAllotmentsList from './components/dms/donations/allotments/pending';
import { DonorsList, RegisterDonor, ViewDonor, EditDonor, OrganizationsList, AddOrganization, ViewOrganization, EditOrganization, CsrPocsList, VolunteersList, RegisterVolunteer, ViewVolunteer, EditVolunteer, SurveysList, AddSurvey, ViewSurvey, EditSurvey, SurveyReport, FillSurvey, EventsList, AddEvent, EditEvent, ViewEvent, CampaignsList, AddCampaign, EditCampaign, ViewCampaign, AppealsList, AddAppeal, EditAppeal, ViewAppeal } from './components/dms';
import AidApplicationsList from './components/dms/aid/applications/list/index.jsx';
import AidApprovalsList from './components/dms/aid/applications/approvals';
import AidWelfareOverview from './components/dms/aid/overview';
import AidApplicationAdd from './components/dms/aid/applications/add';
import AidApplicationView from './components/dms/aid/applications/view';
import AidEntryApplicationsList from './components/dms/aid/applications/entry/list';
import AidEntryApplicationView from './components/dms/aid/applications/entry/view';
import AidDraftsList from './components/dms/aid/applications/drafts/list';
import AidDisbursementsList from './components/dms/aid/disbursements/list';
import AidDisbursementRecord from './components/dms/aid/disbursements/record';
import AidPeopleList from './components/dms/aid/people/list';
import AidPersonView from './components/dms/aid/people/view';
import AidAuditList from './components/dms/aid/audit/list';
import AidAuditView from './components/dms/aid/audit/view';
import { RecurringDonationsList, RecurringDonationView, AddRecurringDonation, UpdateRecurringDonation } from './components/dms/recurring_donations';
import RecurringDonorsList from './components/dms/recurring_donors/list';
import ManualRecurringList from './components/dms/manual_recurring/list';
import RecurringReminderLogsList from './components/dms/recurring_reminder_logs/list';
import RecurringReminderLogView from './components/dms/recurring_reminder_logs/view';
import DonorMergesList from './components/dms/donor_merges/list';
import DonorMergeWizard from './components/dms/donor_merges/merge';
import DonorMergeView from './components/dms/donor_merges/view';
import DonorCsrMigrationsList from './components/dms/donor_csr_migrations/list';
import DonorCsrConvertWizard from './components/dms/donor_csr_migrations/convert';
import DonorCsrMigrationView from './components/dms/donor_csr_migrations/view';
import { SocialPostsList, SocialPostAdd, SocialPostView, SocialPostEdit } from './components/dms/social_posts';
import { UploadPostsList, UploadPostAdd, UploadPostView, UploadPostEdit } from './components/dms/upload_posts';
import AddDonation from './components/donations/online_donations/add';
import AddDonationBox from './components/dms/donation_box/add';
import DonationBoxList from './components/dms/donation_box/list';
import DonationBoxCollectionMonitor from './components/dms/donation_box/collection_monitor';
import ViewDonationBox from './components/dms/donation_box/view';
import CollectionUnitProfile from './components/dms/donation_box/profile';
import EditDonationBox from './components/dms/donation_box/edit';
import RelocateDonationBox from './components/dms/donation_box/relocate';
import {
  CollectionUnitHistory,
  PocHistory,
} from './components/dms/donation_box/history';
import OperationalQueriesList from './components/dms/operational_queries/list';
import OperationalQueryView from './components/dms/operational_queries/view';
import CreateOperationalQuery from './components/dms/operational_queries/add';
import WorkflowsAndOperations from './components/dms/operational_queries/workflows';
import AgentScreen from './components/dms/agent';
import AddDonationBoxDonation from './components/dms/donations/donation_box/add';
import DonationBoxDonationsList from './components/dms/donations/donation_box/list';
import ViewDonationBoxDonation from './components/dms/donations/donation_box/view';
import DmsTodosPage from './components/dms/todos/list';
import {
  TimesheetsPage,
  TimesheetsDashboard,
  InitiativesPage,
  InitiativesDashboard,
} from './components/timesheets';
import FundRaising from './components/dms/fund_raising';
import ReconciliationList from './components/dms/reconciliation/list';
import ReconciliationAdd from './components/dms/reconciliation/add';
import ReconciliationView from './components/dms/reconciliation/view';
import ReconciliationWorkbench from './components/dms/reconciliation_workbench';
import ReconciliationAgentModule from './components/dms/reconciliation_agent';
import ReportingHierarchyModule, {
  PersonHierarchyView,
  PersonHierarchyEdit,
  ReportingEdgesList,
  EmployeeOrganogram,
  HierarchyImport,
} from './components/dms/reporting_hierarchy';
import FollowUpsList from './components/dms/donor_relationship/follow_ups';
import InteractionsList from './components/dms/donor_relationship/interactions';
import AddDonorInteraction from './components/dms/donor_relationship/add';
import DonorRelationshipManagementOverview from './components/dms/donor_relationship/overview';
import FundRaisingDashboardPage from './components/dms/fund_raising_dashboard';
import RecurringPerformanceDashboardPage from './components/dms/recurring_performance_dashboard';
import { EventPledgesList, AddEventPledge, EditEventPledge, ViewEventPledge } from './components/dms/event_pledges';
import {
  CrowdfundingCampaignsList,
  AddCrowdfundingCampaign,
  EditCrowdfundingCampaign,
  ViewCrowdfundingCampaign,
  CrowdfundingFundraisersList,
  AddCrowdfundingFundraiser,
  EditCrowdfundingFundraiser,
  ViewCrowdfundingFundraiser,
} from './components/dms/crowd_funding';
import EmailTemplateList from './components/dms/email_templates/list';
import EmailTemplateForm from './components/dms/email_templates/form';
import CommunicationSend from './components/dms/email_templates/send';
import CommunicationBatchList from './components/dms/email_templates/batches/list';
import CommunicationBatchView from './components/dms/email_templates/batches/view';
import EmailChecklist from './components/communication/email_checklist';
import ReceiptTemplateList from './components/dms/receipt_templates/list';
import ReceiptTemplateForm from './components/dms/receipt_templates/form';
import ViewReceiptTemplate from './components/dms/receipt_templates/view';
import WebsiteDonationProjectList from './components/dms/website_donation_projects/list';
import WebsiteDonationProjectForm from './components/dms/website_donation_projects/form';
import WebsiteHomeHeroList from './components/dms/website_home_hero/list';
import WebsiteHomeHeroForm from './components/dms/website_home_hero/form';
import AddInKindItem from './components/dms/in_kind/in_kind_items/add';
import InKindItemsList from './components/dms/in_kind/in_kind_items/list';
import EditInKindItem from './components/dms/in_kind/in_kind_items/edit';
import ViewInKindItem from './components/dms/in_kind/in_kind_items/view';
import GrantsModulePlaceholder from './components/dms/grants/GrantsModulePlaceholder';
import DonationReports from './components/dms/reports/create';
import ReportsDashboard from './components/dms/reports/dashboard';
import FundraisingSummary from './components/dms/reports/fundraising_summary';
import FundraisingManagementOverview from './components/dms/reports/management_overview';
import ReconciliationDesk from './components/dms/reports/reconciliation_desk';
  import FieldTeamDonationBoxes from './components/dms/reports/field_team_donation_boxes';
  import DonorRetentionRecurring from './components/dms/reports/donor_retention_recurring';
  import DonorProfilesDemographics from './components/dms/reports/donor_profiles_demographics';
  import CampaignRoi from './components/dms/reports/campaign_roi';
  import DmsTargetsList from './components/dms/targets/list';
  import DmsTargetForm from './components/dms/targets/form';
import CountriesList from './components/dms/geographic/countries/list';
import AddCountry from './components/dms/geographic/countries/add';
import RegionsList from './components/dms/geographic/regions/list';
import AddRegion from './components/dms/geographic/regions/add';
import SubRegionsList from './components/dms/geographic/sub_regions/list';
import AddSubRegion from './components/dms/geographic/sub_regions/add';
import DistrictsList from './components/dms/geographic/districts/list';
import AddDistrict from './components/dms/geographic/districts/add';
import TehsilsList from './components/dms/geographic/tehsils/list';
import AddTehsil from './components/dms/geographic/tehsils/add';
import CitiesList from './components/dms/geographic/cities/list';
import AddCity from './components/dms/geographic/cities/add';
import RoutesList from './components/dms/geographic/routes/list';
import AddRoute from './components/dms/geographic/routes/add';
import TasksPage from './components/admin/tasks';
import AddTask from './components/admin/tasks/add';
import UpdateTask from './components/admin/tasks/update';
import ViewTask from './components/admin/tasks/view';
import TaskReports from './components/admin/tasks/reports';
import TaskReceipt from './components/admin/tasks/taskrecipt';
import UpdateTicket from './components/admin/complaints/tickets/update';
import TicketReceipt from './components/admin/complaints/tickets/receipt';
import ComplaintCasesPage from './components/admin/complaints/cases';
import AddComplaintCase from './components/admin/complaints/cases/add';
import ComplaintRequestView from './components/admin/complaints/cases/view/ComplaintRequestView';
import TrackComplaintCase from './components/admin/complaints/cases/track';
import PublicTrackingPage from './components/progress_tracking/public';
import TemplatesList from './components/progress_tracking/admin/templates/list';
import TemplateAdd from './components/progress_tracking/admin/templates/add';
import TemplateView from './components/progress_tracking/admin/templates/view';
import TrackersList from './components/progress_tracking/admin/trackers/list';
import TrackersAdd from './components/progress_tracking/admin/trackers/add';
import TrackersView from './components/progress_tracking/admin/trackers/view';
import StepsList from './components/progress_tracking/admin/steps/list';
import StepView from './components/progress_tracking/admin/steps/view';
import EvidenceView from './components/progress_tracking/admin/evidence/view';
import ProgressTemplateDashboard from './components/admin/dashboard/progress_template_dashboard';
import CeoDashboard from './components/ceo-office/dashboard';
import QuickNote from './components/ceo-office/note/quick-note';
import InstructionRegister from './components/ceo-office/instruction-register';
import CeoNoteView from './components/ceo-office/note/note-view';
import CeoComplaintsList from './components/admin/ceo_complaints/list';
import CeoComplaintAdd from './components/admin/ceo_complaints/add';
import CeoComplaintView from './components/admin/ceo_complaints/view';
// import Reports from './components/ceo-office/reports';
import './styles/screen-theme.css';

const LegacyTicketDetailRedirect = ({ destination }) => {
  const { id } = useParams();
  return <Navigate to={`/complaints/${destination}/${id}?request=help`} replace />;
};

const App = () => {
  return (<React.Fragment>
            <Router>
              <NavigationHistoryProvider>
              <ThemeProvider>
              <AuthProvider>
                <OfflineProvider>
                <NotificationProvider>
                  <SummaryProvider>
                    <InKindItemsProvider>
                      <div className="app-container">
                        {/* Sidebar - only show on protected routes */}
                        <Routes>
                    <Route path="/" element={<Login />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    {/* Central apps portal — no sidebar / ERP chrome */}
                    <Route path="/my-apps" element={<MyApps />} />
                    <Route
                      path="/*"
                      element={
                          <div className="app-layout">
                            <Sidebar />
                            <main className="app-main">
                              <Routes>
                                {/* Main Dashboard Routes */}
                                <Route path="/tracking/:token" element={<PublicTrackingPage />} />
                                <Route path="/progress/templates" element={<TemplatesList />} />
                                <Route path="/progress/templates/add" element={<TemplateAdd />} />
                                <Route path="/progress/templates/:id" element={<TemplateView />} />
                                <Route path="/progress/trackers" element={<TrackersList />} />
                                <Route path="/progress/trackers/add" element={<TrackersAdd />} />
                                <Route path="/progress/trackers/:id" element={<TrackersView />} />
                                <Route path="/progress/trackers/:trackerId/steps" element={<StepsList />} />
                                <Route path="/progress/trackers/:trackerId/steps/:stepId" element={<StepView />} />
                                <Route path="/progress/trackers/:trackerId/steps/:stepId/evidence/:evidenceId" element={<EvidenceView />} />
                                <Route path="/store" element={<Store />} />
                                <Route path="/procurements" element={<Procurements />} />
                                <Route path="/program" element={<Program />} />
                                <Route path="/accounts_and_finance" element={<AccountsAndFinance />} />
                                <Route path="/admin" element={<AdminDashboard />} />
                                <Route path="/admin/progress-template-dashboard" element={<ProgressTemplateDashboard />} />
                                <Route path="/welcome" element={<Program />} />

                                {/* User Management Routes */}
                                <Route path="/admin/users" element={<UserList />} />
                                <Route path="/admin/users/create" element={<CreateUser />} />
                                <Route path="/admin/users/edit/:id" element={<UpdateUser />} />
                                <Route
                                  path="/admin/software-assignments"
                                  element={<SoftwareAssignments />}
                                />
                                {/* Role Creation / Permission Roles */}
                                <Route
                                  path="/admin/permission-roles"
                                  element={<PermissionRolesList />}
                                />
                                <Route
                                  path="/admin/permission-roles/create"
                                  element={<PermissionRoleForm />}
                                />
                                <Route
                                  path="/admin/permission-roles/edit/:id"
                                  element={<PermissionRoleForm />}
                                />
                                {/* Reporting Hierarchy (standalone store; legacy manager_id unchanged) */}
                                <Route
                                  path="/dms/reporting-hierarchy"
                                  element={<ReportingHierarchyModule />}
                                />
                                <Route
                                  path="/dms/reporting-hierarchy/organogram"
                                  element={<EmployeeOrganogram />}
                                />
                                <Route
                                  path="/dms/reporting-hierarchy/import"
                                  element={<HierarchyImport />}
                                />
                                <Route
                                  path="/dms/reporting-hierarchy/edges"
                                  element={<ReportingEdgesList />}
                                />
                                <Route
                                  path="/dms/reporting-hierarchy/assign"
                                  element={<PersonHierarchyEdit />}
                                />
                                <Route
                                  path="/dms/reporting-hierarchy/people/:userId"
                                  element={<PersonHierarchyView />}
                                />
                                <Route
                                  path="/dms/reporting-hierarchy/people/:userId/edit"
                                  element={<PersonHierarchyEdit />}
                                />
                                <Route
                                  path="/admin/api-keys"
                                  element={<ApiKeysList />}
                                />
                                <Route path="/profile" element={<ProfileRedirect />} />
                                <Route path="/users/:id" element={<UserView />} />
                                <Route path="/users/:id/performance" element={<UserPerformance />} />
                                
                                {/* Store Report Routes - Nested under /store */}
                                <Route path="/store/reports/add" element={<AddStoreReport />} />
                                <Route path="/store/reports/list" element={<StoreReportsList />} />
                                <Route path="/store/reports/update/:id" element={<UpdateStoreReport />} />
                                <Route path="/store/reports/view/:id" element={<ViewStoreReport />} />
                                
                                {/* Applications Report Routes - Nested under /program */}
                                <Route path="/program/applications_reports" element={<ApplicationReportsList />} />
                                <Route path="/program/applications_reports/add" element={<CreateApplicationReport />} />
                                <Route path="/program/applications_reports/edit_application_report/:id" element={<UpdateApplicationReport />} />
                                <Route path="/program/applications_reports/view_application_report/:id" element={<ViewApplicationReport />} />

                                {/* Subprogram CRUD Routes */}
                                <Route path="/program/subprograms" element={<SubprogramsList />} />
                                <Route path="/program/subprograms/add" element={<AddSubprogram />} />
                                <Route path="/program/subprograms/update/:id" element={<UpdateSubprogram />} />
                                <Route path="/program/subprograms/view/:id" element={<ViewSubprogram />} />

                                {/* Program CRUD Routes */}
                                <Route path="/program/programs" element={<ProgramsList />} />
                                <Route path="/program/programs/add" element={<AddProgram />} />
                                <Route path="/program/programs/update/:id" element={<UpdateProgram />} />
                                <Route path="/program/programs/view/:id" element={<ViewProgram />} />

                                <Route path="/program/dream_schools" element={<DreamSchoolsList />} />
                                <Route path="/program/dream_schools/add" element={<AddDreamSchool />} />
                                <Route path="/program/dream_schools/update/:id" element={<UpdateDreamSchool />} />
                                <Route path="/program/dream_schools/view/:id" element={<ViewDreamSchool />} />
                                <Route path="/program/dream_school_reports" element={<DreamSchoolReportsList />} />
                                <Route path="/program/dream_school_reports/add" element={<AddDreamSchoolReport />} />
                                <Route path="/program/dream_school_reports/edit/:id" element={<EditDreamSchoolReport />} />
                                <Route path="/program/dream_school_reports/view/:id" element={<ViewDreamSchoolReport />} />

                                {/* AAS Collection Centers Reports */}
                                <Route path="/program/aas_collection_centers_reports" element={<AasCollectionCentersReportsList />} />
                                <Route path="/program/aas_collection_centers_reports/add" element={<AddAasCollectionCentersReport />} />
                                <Route path="/program/aas_collection_centers_reports/update/:id" element={<UpdateAasCollectionCentersReport />} />
                                <Route path="/program/aas_collection_centers_reports/view/:id" element={<ViewAasCollectionCentersReport />} />

                                {/* Al Hasanain CLG */}
                                <Route path="/program/al_hasanain_clg" element={<AlHasanainClgList />} />
                                <Route path="/program/al_hasanain_clg/add" element={<AddAlHasanainClg />} />
                                <Route path="/program/al_hasanain_clg/update/:id" element={<UpdateAlHasanainClg />} />
                                <Route path="/program/al_hasanain_clg/view/:id" element={<ViewAlHasanainClg />} />
                                
                                {/* Ration Report Routes - Nested under /program */}
                                <Route path="/program/ration_report/add" element={<AddRationReport />} />
                                <Route path="/program/ration_report/list" element={<RationReportList />} />
                                <Route path="/program/ration_report/view/:id" element={<ViewRationReport />} />
                                <Route path="/program/ration_report/update/:id" element={<UpdateRationReport />} />
                                
                                {/* Marriage Gifts Report Routes - Nested under /program */}
                                <Route path="/program/marriage_gifts/reports/add" element={<AddMarriageGiftsReport />} />
                                <Route path="/program/marriage_gifts/reports/list" element={<MarriageGiftsList />} />
                                <Route path="/program/marriage_gifts/reports/update/:id" element={<UpdateMarriageGiftsReport />} />
                                <Route path="/program/marriage_gifts/reports/view/:id" element={<ViewMarriageGiftsReport />} />
                                
                                {/* Financial Assistance Reports */}
                                <Route path="/program/financial_assistance/reports/add" element={<AddFinancialAssistanceReport />} />
                                <Route path="/program/financial_assistance/reports/list" element={<FinancialAssistanceList />} />
                                <Route path="/program/financial_assistance/reports/update/:id" element={<UpdateFinancialAssistanceReport />} />
                                <Route path="/program/financial_assistance/reports/view/:id" element={<ViewFinancialAssistanceReport />} />

                                {/* Sewing Machine Reports */}
                                <Route path="/program/sewing_machine/reports/add" element={<AddSewingMachineReport />} />
                                <Route path="/program/sewing_machine/reports/list" element={<SewingMachineList />} />
                                <Route path="/program/sewing_machine/reports/update/:id" element={<UpdateSewingMachineReport />} />
                                <Route path="/program/sewing_machine/reports/view/:id" element={<ViewSewingMachineReport />} />

                                {/* Wheel Chair or Crutches Reports */}
                                <Route path="/program/wheel_chair_or_crutches/reports/add" element={<AddWheelChairOrCrutchesReport />} />
                                <Route path="/program/wheel_chair_or_crutches/reports/list" element={<WheelChairOrCrutchesList />} />
                                <Route path="/program/wheel_chair_or_crutches/reports/update/:id" element={<UpdateWheelChairOrCrutchesReport />} />
                                <Route path="/program/wheel_chair_or_crutches/reports/view/:id" element={<ViewWheelChairOrCrutchesReport />} />

                                {/* Health Reports */}
                                <Route path="/program/health/reports/add" element={<AddHealthReport />} />
                                <Route path="/program/health/reports/list" element={<HealthReportsList />} />
                                <Route path="/program/health/reports/update/:id" element={<UpdateHealthReport />} />
                                <Route path="/program/health/reports/view/:id" element={<ViewHealthReport />} />

                                {/* Water Reports */}
                                <Route path="/program/water/reports/add" element={<AddWaterReport />} />
                                <Route path="/program/water/reports/list" element={<WaterReportsList />} />
                                <Route path="/program/water/reports/update/:id" element={<UpdateWaterReport />} />
                                <Route path="/program/water/reports/view/:id" element={<ViewWaterReport />} />

                                {/* Kasb Reports */}
                                <Route path="/program/kasb/reports/add" element={<AddKasbReport />} />
                                <Route path="/program/kasb/reports/list" element={<KasbReportsList />} />
                                <Route path="/program/kasb/reports/update/:id" element={<UpdateKasbReport />} />
                                <Route path="/program/kasb/reports/view/:id" element={<ViewKasbReport />} />

                                {/* Kasb Training Reports */}
                                <Route path="/program/kasb-training/reports" element={<ListKasbTrainingReports />} />
                                <Route path="/program/kasb-training/reports/add" element={<AddKasbTrainingReport />} />
                                <Route path="/program/kasb-training/reports/update/:id" element={<UpdateKasbTrainingReport />} />
                                <Route path="/program/kasb-training/reports/view/:id" element={<ViewKasbTrainingReport />} />

                                {/* Education Reports */}
                                <Route path="/program/education/reports/list" element={<ListEducationReports />} />
                                <Route path="/program/education/reports/add" element={<AddEducationReport />} />
                                <Route path="/program/education/reports/update/:id" element={<UpdateEducationReport />} />
                                <Route path="/program/education/reports/view/:id" element={<ViewEducationReport />} />

                                {/* Tree Plantation Reports */}
                                <Route path="/program/tree_plantation/reports/add" element={<AddTreePlantationReport />} />
                                <Route path="/program/tree_plantation/reports/list" element={<TreePlantationReportsList />} />
                                <Route path="/program/tree_plantation/reports/update/:id" element={<UpdateTreePlantationReport />} />
                                <Route path="/program/tree_plantation/reports/view/:id" element={<ViewTreePlantationReport />} />

                                {/* Area Ration Reports */}
                                <Route path="/program/area_ration/reports/add" element={<AddAreaRationReport />} />
                                <Route path="/program/area_ration/reports/list" element={<AreaRationReportsList />} />
                                <Route path="/program/area_ration/reports/update/:id" element={<UpdateAreaRationReport />} />
                                <Route path="/program/area_ration/reports/view/:id" element={<ViewAreaRationReport />} />

                                {/* Procurements Report Routes - Nested under /procurements */}
                                <Route path="/procurements/reports/add" element={<AddProcurementReport />} />
                                <Route path="/procurements/reports/list" element={<ProcurementReportsList />} />
                                <Route path="/procurements/reports/update/:id" element={<UpdateProcurementReport />} />
                                <Route path="/procurements/reports/view/:id" element={<ViewProcurementReport />} />

                                {/* Accounts & Finance Report Routes - Nested under /accounts_and_finance */}
                                <Route path="/accounts_and_finance/reports/add" element={<AddAccountsAndFinanceReport />} />
                                <Route path="/accounts_and_finance/reports/list" element={<AccountsAndFinanceReportsList />} />
                                <Route path="/accounts_and_finance/reports/update/:id" element={<UpdateAccountsAndFinanceReport />} />
                                <Route path="/accounts_and_finance/reports/view/:id" element={<ViewAccountsAndFinanceReport />} />

                                {/* Targets Routes */}
                                <Route path="/program/targets/reports/list" element={<TargetsList />} />
                                <Route path="/program/targets/reports/add" element={<AddTarget />} />
                                <Route path="/program/targets/reports/update/:id" element={<UpdateTarget />} />
                                <Route path="/program/targets/reports/view/:id" element={<ViewTarget />} />   

                                {/* HR */}
                                <Route path="/hr/career/applications/list" element={<AdminApplicationsList />} />
                                <Route path="/hr/career/applications/view/:id" element={<AdminApplicationView />} />
                                
                                {/* Jobs Routes */}
                                <Route path="/hr/careers/jobs/list" element={<JobsList />} />
                                <Route path="/hr/careers/jobs/add" element={<AddJob />} />
                                <Route path="/hr/careers/jobs/edit/:id" element={<AddJob />} />
                                <Route path="/hr/careers/jobs/view/:id" element={<ViewJob />} />

                                <Route path="/hr/resume-collection/list" element={<ResumeCollectionList />} />
                                <Route path="/hr/resume-collection/add" element={<ResumeCollectionAdd />} />
                                <Route path="/hr/resume-collection/view/:id" element={<ResumeCollectionView />} />
                                
                                {/* Fund Raising Welcome */}
                                <Route path="/fund_raising" element={<FundRaising />} />
                                <Route path="/fund_raising/dashboard" element={<FundRaisingDashboardPage />} />
                                <Route path="/fund_raising/recurring-performance" element={<RecurringPerformanceDashboardPage />} />
                                {/* DMS Section Routes (supporting underscore and hyphen variants) */}
                                <Route path="/dms/donation_box/add" element={<AddDonationBox />} />
                                <Route path="/dms/donation-box/add" element={<AddDonationBox />} />
                                <Route path="/dms/donation-boxes/add" element={<AddDonationBox />} />
                                <Route path="/dms/donation_box/list" element={<DonationBoxList />} />
                                <Route path="/dms/donation-box/list" element={<DonationBoxList />} />
                                <Route path="/dms/donation-boxes/list" element={<DonationBoxList />} />
                                <Route path="/dms/donation-box-collections/overview" element={<DonationBoxCollectionMonitor />} />
                                <Route path="/dms/agent" element={<AgentScreen />} />
                                <Route path="/fund_raising/agent" element={<AgentScreen />} />
                                <Route path="/dms/donation_box/view/:id" element={<ViewDonationBox />} />
                                <Route path="/dms/donation-box/view/:id" element={<ViewDonationBox />} />
                                <Route path="/dms/donation-boxes/view/:id" element={<ViewDonationBox />} />
                                <Route path="/dms/donation_box/profile/:id" element={<CollectionUnitProfile />} />
                                <Route path="/dms/donation-box/profile/:id" element={<CollectionUnitProfile />} />
                                <Route path="/dms/donation-boxes/profile/:id" element={<CollectionUnitProfile />} />
                                <Route path="/dms/poc/profile/:id" element={<CollectionUnitProfile />} />
                                <Route path="/dms/pocs/profile/:id" element={<CollectionUnitProfile />} />
                                <Route path="/dms/csr-pocs/profile/:id" element={<CollectionUnitProfile />} />
                                <Route path="/dms/donation_box/edit/:id" element={<EditDonationBox />} />
                                <Route path="/dms/donation-box/edit/:id" element={<EditDonationBox />} />
                                <Route path="/dms/donation-boxes/edit/:id" element={<EditDonationBox />} />
                                <Route path="/dms/donation_box/relocate/:id" element={<RelocateDonationBox />} />
                                <Route path="/dms/donation-box/relocate/:id" element={<RelocateDonationBox />} />
                                <Route path="/dms/donation-boxes/relocate/:id" element={<RelocateDonationBox />} />
                                <Route path="/dms/donation_box/history/:id" element={<CollectionUnitHistory />} />
                                <Route path="/dms/donation-box/history/:id" element={<CollectionUnitHistory />} />
                                <Route path="/dms/donation-boxes/history/:id" element={<CollectionUnitHistory />} />
                                <Route path="/dms/csr-pocs/history/:id" element={<PocHistory />} />
                                <Route path="/dms/poc/history/:id" element={<PocHistory />} />
                                <Route path="/dms/pocs/history/:id" element={<PocHistory />} />
                                <Route path="/dms/donation-box-donations/add" element={<AddDonationBoxDonation />} />
                                <Route path="/dms/donation-box-donations/add/:id" element={<AddDonationBoxDonation />} />
                                <Route path="/dms/donation-box-donations/list" element={<DonationBoxDonationsList />} />
                                <Route path="/dms/donation-box-donations/list/:id" element={<DonationBoxDonationsList />} />
                                <Route path="/dms/donation-box-donations/view/:id" element={<ViewDonationBoxDonation />} />
                                <Route path="/dms/todos" element={<DmsTodosPage />} />
                                
                                {/* Donations Routes */}
                                <Route path="/donations/online_donations/list" element={<OnlineDonationsList key="online-donations-list" />} />
                                <Route path="/donations/allotments/pending" element={<PendingAllotmentsList />} />
                                <Route path="/donations/offline_donations/list" element={<OnlineDonationsList key="offline-donations-list" />} />
                                <Route path="/donations/online_donations/view/:id" element={<ViewOnlineDonation />} />
                                <Route path="/donations/offline_donations/view/:id" element={<ViewOnlineDonation />} />
                                <Route path="/donations/online_donations/update/:id" element={<UpdateOnlineDonation />} />
                                <Route path="/donations/offline_donations/update/:id" element={<UpdateOnlineDonation />} />
                                <Route path="/donations/online_donations/add" element={<AddDonation />} />
                                <Route path="/donations/offline_donations/add" element={<AddDonation />} /> 

                                {/* Recurring Donations (Stripe / ledger subscriptions) */}
                                <Route path="/dms/recurring-donations/list" element={<RecurringDonationsList />} />
                                <Route path="/dms/recurring-donations/add" element={<AddRecurringDonation />} />
                                <Route path="/dms/recurring-donations/update/:id" element={<UpdateRecurringDonation />} />
                                <Route path="/dms/recurring-donations/view/:id" element={<RecurringDonationView />} />
                                <Route path="/dms/recurring-donors/list" element={<RecurringDonorsList />} />
                                <Route path="/dms/recurring-donors/add" element={<RegisterDonor />} />
                                <Route path="/dms/event-pledges/list" element={<EventPledgesList />} />
                                <Route path="/dms/event-pledges/add" element={<AddEventPledge />} />
                                <Route path="/dms/event-pledges/edit/:id" element={<EditEventPledge />} />
                                <Route path="/dms/event-pledges/view/:id" element={<ViewEventPledge />} />
                                <Route path="/dms/manual-recurring/list" element={<ManualRecurringList />} />
                                <Route path="/dms/recurring-reminder-logs/list" element={<RecurringReminderLogsList />} />
                                <Route path="/dms/recurring-reminder-logs/view/:id" element={<RecurringReminderLogView />} />
                                <Route path="/dms/donor-merges/list" element={<DonorMergesList />} />
                                <Route path="/dms/donor-merges/merge" element={<DonorMergeWizard />} />
                                <Route path="/dms/donor-merges/view/:id" element={<DonorMergeView />} />
                                <Route path="/dms/donor-csr-migrations/list" element={<DonorCsrMigrationsList />} />
                                <Route path="/dms/donor-csr-migrations/convert" element={<DonorCsrConvertWizard />} />
                                <Route path="/dms/donor-csr-migrations/view/:id" element={<DonorCsrMigrationView />} />

                                {/* Social Posts (Buffer) */}
                                <Route path="/dms/social-posts/list" element={<SocialPostsList />} />
                                <Route path="/dms/social-posts/add" element={<SocialPostAdd />} />
                                <Route path="/dms/social-posts/view/:id" element={<SocialPostView />} />
                                <Route path="/dms/social-posts/edit/:id" element={<SocialPostEdit />} />
                                <Route path="/dms/upload-posts/list" element={<UploadPostsList />} />
                                <Route path="/dms/upload-posts/add" element={<UploadPostAdd />} />
                                <Route path="/dms/upload-posts/view/:id" element={<UploadPostView />} />
                                <Route path="/dms/upload-posts/edit/:id" element={<UploadPostEdit />} />
                                
                                {/* Donors Routes */}
                                <Route path="/dms/donors/list" element={<DonorsList key="donors-list" />} />
                                <Route path="/dms/online_donors/list" element={<DonorsList key="online-donors-list" />} />
                                <Route path="/dms/offline_donors/list" element={<DonorsList key="offline-donors-list" />} />
                                <Route path="/dms/donors/view/:id" element={<ViewDonor />} />
                                <Route path="/dms/online_donors/view/:id" element={<ViewDonor />} />
                                <Route path="/dms/offline_donors/view/:id" element={<ViewDonor />} />
                                <Route path="/dms/donors/:donorId/donations" element={<OnlineDonationsList key="donor-donations-list" />} />
                                <Route path="/dms/online_donors/:donorId/donations" element={<OnlineDonationsList key="online-donor-donations-list" />} />
                                <Route path="/dms/offline_donors/:donorId/donations" element={<OnlineDonationsList key="offline-donor-donations-list" />} />
                                <Route path="/dms/donors/add" element={<RegisterDonor />} />
                                <Route path="/dms/online_donors/add" element={<RegisterDonor />} />
                                <Route path="/dms/offline_donors/add" element={<RegisterDonor />} />
                                <Route path="/dms/donors/edit/:id" element={<EditDonor />} />
                                <Route path="/dms/online_donors/edit/:id" element={<EditDonor />} />
                                <Route path="/dms/offline_donors/edit/:id" element={<EditDonor />} />

                                {/* CSR Donors (Organization → Branch → Sub-branch) */}
                                <Route path="/dms/csr-donations/list" element={<OnlineDonationsList key="csr-donations-hub-list" />} />
                                <Route path="/dms/csr-donations/add" element={<AddDonation />} />
                                <Route path="/dms/csr-donations/view/:id" element={<ViewOnlineDonation />} />
                                <Route path="/dms/csr-donations/update/:id" element={<UpdateOnlineDonation />} />
                                <Route path="/dms/in-kind-donations/list" element={<OnlineDonationsList key="in-kind-donations-hub-list" />} />
                                <Route path="/dms/in-kind-donations/add" element={<AddDonation />} />
                                <Route path="/dms/in-kind-donations/view/:id" element={<ViewOnlineDonation />} />
                                <Route path="/dms/in-kind-donations/update/:id" element={<UpdateOnlineDonation />} />
                                <Route path="/dms/csr-donors/:csrDonorId/donations" element={<OnlineDonationsList key="csr-donor-donations-list" />} />
                                <Route path="/dms/csr-donors/:csrDonorId/donations/view/:id" element={<ViewOnlineDonation />} />
                                <Route path="/dms/csr-donors/:csrDonorId/donations/update/:id" element={<UpdateOnlineDonation />} />
                                <Route path="/dms/csr-donors/list" element={<OrganizationsList />} />
                                <Route path="/dms/csr-donors/add" element={<AddOrganization />} />
                                <Route path="/dms/csr-donors/view/:id" element={<ViewOrganization />} />
                                <Route path="/dms/csr-donors/edit/:id" element={<EditOrganization />} />
                                <Route path="/dms/csr-pocs/list" element={<CsrPocsList />} />
                                <Route path="/dms/collection-unit-pocs/list" element={<CsrPocsList />} />
                                <Route path="/dms/donation_box/pocs/list" element={<CsrPocsList />} />
                                <Route path="/dms/operational-queries/list" element={<OperationalQueriesList />} />
                                <Route path="/dms/operational-queries/add" element={<CreateOperationalQuery />} />
                                <Route path="/dms/operational-queries/workflows" element={<WorkflowsAndOperations />} />
                                <Route path="/dms/operational-queries/view/:id" element={<OperationalQueryView />} />
                                <Route path="/dms/organizations/list" element={<OrganizationsList />} />
                                <Route path="/dms/organizations/add" element={<AddOrganization />} />
                                <Route path="/dms/organizations/view/:id" element={<ViewOrganization />} />
                                <Route path="/dms/organizations/edit/:id" element={<EditOrganization />} />

                                <Route path="/dms/aid/overview" element={<AidWelfareOverview />} />
                                <Route path="/dms/aid/applications/list" element={<AidApplicationsList />} />
                                <Route path="/dms/aid/applications/drafts/list" element={<AidDraftsList />} />
                                <Route path="/dms/aid/applications/drafts/view/:id" element={<AidEntryApplicationView />} />
                                <Route path="/dms/aid/applications/entry/list" element={<AidEntryApplicationsList />} />
                                <Route path="/dms/aid/applications/entry/view/:id" element={<AidEntryApplicationView />} />
                                <Route path="/dms/aid/applications/approvals" element={<AidApprovalsList />} />
                                <Route path="/dms/aid/disbursements/list" element={<AidDisbursementsList />} />
                                <Route path="/dms/aid/disbursements/record/:id" element={<AidDisbursementRecord />} />
                                <Route path="/dms/aid/applications/add" element={<AidApplicationAdd />} />
                                <Route path="/dms/aid/applications/edit/:id" element={<AidApplicationAdd />} />
                                <Route path="/dms/aid/applications/view/:id" element={<AidApplicationView />} />
                                <Route path="/dms/aid/audit/list" element={<AidAuditList />} />
                                <Route path="/dms/aid/audit/applications/:id" element={<AidAuditView />} />
                                <Route path="/dms/aid/people/list" element={<AidPeopleList />} />
                                <Route path="/dms/aid/people/view/:id" element={<AidPersonView />} />

                                
                                {/* Volunteers Routes */}
                                <Route path="/dms/volunteers/list" element={<VolunteersList />} />
                                <Route path="/dms/volunteers/view/:id" element={<ViewVolunteer />} />
                                <Route path="/dms/volunteers/add" element={<RegisterVolunteer />} />
                                <Route path="/dms/volunteers/edit/:id" element={<EditVolunteer />} />
                                {/* <Route path="/donors/update/:id" element={<UpdateDonor />} /> */}
                                {/* In-Kind Items Routes */}
                                <Route path="/dms/in-kind-items/list" element={<InKindItemsList />} />
                                <Route path="/dms/in-kind-items/add" element={<AddInKindItem />} />
                                <Route path="/dms/in-kind-items/edit/:id" element={<EditInKindItem />} />
                                <Route path="/dms/in-kind-items/view/:id" element={<ViewInKindItem />} />

                                {/* Grants Routes */}
                                <Route path="/dms/grants/funders" element={<GrantsModulePlaceholder />} />
                                <Route path="/dms/grants/applications" element={<GrantsModulePlaceholder />} />
                                <Route path="/dms/grants/disbursements" element={<GrantsModulePlaceholder />} />
                                <Route path="/dms/grants" element={<GrantsModulePlaceholder />} />

                                {/* Donation Emails Route */}
                                <Route path="/dms/reports/create" element={<DonationReports />} />
                                <Route path="/dms/reports/dashboard" element={<ReportsDashboard />} />
                                <Route path="/dms/reports-dashboard" element={<ReportsDashboard />} />
                                <Route path="/fund_raising/reports-dashboard" element={<ReportsDashboard />} />
                                <Route path="/dms/reports/fundraising-summary" element={<FundraisingSummary />} />
                                <Route path="/dms/fundraising-summary" element={<FundraisingSummary />} />
                                <Route path="/fund_raising/fundraising-summary" element={<FundraisingSummary />} />
                                <Route path="/dms/reports/management-overview" element={<FundraisingManagementOverview />} />
                                <Route path="/dms/management-overview" element={<FundraisingManagementOverview />} />
                                <Route path="/fund_raising/management-overview" element={<FundraisingManagementOverview />} />
                                <Route path="/dms/reports/reconciliation-desk" element={<ReconciliationDesk />} />
                                <Route path="/dms/reconciliation-desk" element={<ReconciliationDesk />} />
                                <Route path="/fund_raising/reconciliation-desk" element={<ReconciliationDesk />} />
                                <Route path="/dms/reports/field-team-donation-boxes" element={<FieldTeamDonationBoxes />} />
                                <Route path="/dms/field-team-donation-boxes" element={<FieldTeamDonationBoxes />} />
                                <Route path="/fund_raising/field-team-donation-boxes" element={<FieldTeamDonationBoxes />} />
                                <Route path="/dms/reports/donor-retention-recurring" element={<DonorRetentionRecurring />} />
                                <Route path="/dms/donor-retention-recurring" element={<DonorRetentionRecurring />} />
                                <Route path="/fund_raising/donor-retention-recurring" element={<DonorRetentionRecurring />} />
                                <Route path="/dms/reports/donor-profiles-demographics" element={<DonorProfilesDemographics />} />
                                <Route path="/dms/donor-profiles-demographics" element={<DonorProfilesDemographics />} />
                                <Route path="/fund_raising/donor-profiles-demographics" element={<DonorProfilesDemographics />} />
                                <Route path="/dms/reports/campaign-roi" element={<CampaignRoi />} />
                                <Route path="/dms/campaign-roi" element={<CampaignRoi />} />
                                <Route path="/fund_raising/campaign-roi" element={<CampaignRoi />} />
                                <Route path="/dms/targets/list" element={<DmsTargetsList />} />
                                <Route path="/dms/targets/add" element={<DmsTargetForm />} />
                                <Route path="/dms/targets/edit/:id" element={<DmsTargetForm />} />

                                {/* Geographic (Countries → Regions → Districts → Tehsils → Cities → Routes) */}
                                <Route path="/dms/geographic/countries/list" element={<CountriesList />} />
                                <Route path="/dms/geographic/countries/add" element={<AddCountry />} />
                                <Route path="/dms/geographic/regions/list" element={<RegionsList />} />
                                <Route path="/dms/geographic/regions/add" element={<AddRegion />} />
                                <Route path="/dms/geographic/sub-regions/list" element={<SubRegionsList />} />
                                <Route path="/dms/geographic/sub-regions/add" element={<AddSubRegion />} />
                                <Route path="/dms/geographic/districts/list" element={<DistrictsList />} />
                                <Route path="/dms/geographic/districts/add" element={<AddDistrict />} />
                                <Route path="/dms/geographic/tehsils/list" element={<TehsilsList />} />
                                <Route path="/dms/geographic/tehsils/add" element={<AddTehsil />} />
                                <Route path="/dms/geographic/cities/list" element={<CitiesList />} />
                                <Route path="/dms/geographic/cities/add" element={<AddCity />} />
                                <Route path="/dms/geographic/routes/list" element={<RoutesList />} />
                                <Route path="/dms/geographic/routes/add" element={<AddRoute />} />

                                {/* Surveys */}
                                <Route path="/dms/surveys/list" element={<SurveysList />} />
                                <Route path="/dms/surveys/add" element={<AddSurvey />} />
                                <Route path="/dms/surveys/view/:id" element={<ViewSurvey />} />
                                <Route path="/dms/surveys/edit/:id" element={<EditSurvey />} />
                                <Route path="/dms/surveys/fill/:id" element={<FillSurvey />} />
                                <Route path="/dms/surveys/report/:id" element={<SurveyReport />} />

                                {/* Events */}
                                <Route path="/dms/events/list" element={<EventsList />} />
                                <Route path="/dms/events/add" element={<AddEvent />} />
                                <Route path="/dms/events/view/:id" element={<ViewEvent />} />
                                <Route path="/dms/events/edit/:id" element={<EditEvent />} />

                                {/* Campaigns */}
                                <Route path="/dms/campaigns/list" element={<CampaignsList />} />
                                <Route path="/dms/campaigns/add" element={<AddCampaign />} />
                                <Route path="/dms/campaigns/view/:id" element={<ViewCampaign />} />
                                <Route path="/dms/campaigns/edit/:id" element={<EditCampaign />} />

                                {/* Crowdfunding / P2P */}
                                <Route path="/dms/crowd-funding/list" element={<CrowdfundingCampaignsList />} />
                                <Route path="/dms/crowd-funding/add" element={<AddCrowdfundingCampaign />} />
                                <Route path="/dms/crowd-funding/view/:id" element={<ViewCrowdfundingCampaign />} />
                                <Route path="/dms/crowd-funding/edit/:id" element={<EditCrowdfundingCampaign />} />
                                <Route path="/dms/crowd-funding/fundraisers/list" element={<CrowdfundingFundraisersList />} />
                                <Route path="/dms/crowd-funding/fundraisers/add" element={<AddCrowdfundingFundraiser />} />
                                <Route path="/dms/crowd-funding/fundraisers/view/:id" element={<ViewCrowdfundingFundraiser />} />
                                <Route path="/dms/crowd-funding/fundraisers/edit/:id" element={<EditCrowdfundingFundraiser />} />

                                {/* Appeals */}
                                <Route path="/dms/appeals/list" element={<AppealsList />} />
                                <Route path="/dms/appeals/add" element={<AddAppeal />} />
                                <Route path="/dms/appeals/view/:id" element={<ViewAppeal />} />
                                <Route path="/dms/appeals/edit/:id" element={<EditAppeal />} />

                                {/* Email Template Routes */}
                                <Route path="/dms/email_templates/list" element={<EmailTemplateList />} />
                                <Route path="/dms/email_templates/add" element={<EmailTemplateForm />} />
                                <Route path="/dms/email_templates/send" element={<CommunicationSend />} />
                                <Route path="/dms/email_templates/batches" element={<CommunicationBatchList />} />
                                <Route path="/dms/email_templates/batches/:batchId" element={<CommunicationBatchView />} />
                                <Route path="/email-checklist" element={<EmailChecklist />} />
                                <Route path="/dms/email_templates/edit/:id" element={<EmailTemplateForm />} />

                                {/* CEO Office Routes */}
                                <Route path="/ceo-office/dashboard" element={<CeoDashboard />} />
                                <Route path="/ceo-office/quick-note" element={<QuickNote />} />
                                <Route path="/ceo-notes" element={<QuickNote />} />
                                <Route path="/ceo-office/instruction-register" element={<InstructionRegister />} />
                                <Route path="/ceo-office/notes/:id" element={<CeoNoteView />} />
                                <Route path="/ceo-office/ceo-complaints/list" element={<CeoComplaintsList />} />
                                <Route path="/ceo-office/ceo-complaints/add" element={<CeoComplaintAdd />} />
                                <Route path="/ceo-office/ceo-complaints/view/:id" element={<CeoComplaintView />} />
                                {/* <Route path="/ceo-office/reports" element={<Reports />} /> */}
                                <Route path="/ceo-office" element={<Navigate to="/ceo-office/dashboard" replace />} />

                                {/* Receipt Template Routes */}
                                <Route path="/dms/receipt_templates/list" element={<ReceiptTemplateList />} />
                                <Route path="/dms/receipt_templates/add" element={<ReceiptTemplateForm />} />
                                <Route path="/dms/receipt_templates/edit/:id" element={<ReceiptTemplateForm />} />
                                <Route path="/dms/receipt_templates/view/:id" element={<ViewReceiptTemplate />} />

                                <Route path="/dms/website_donation_projects/list" element={<WebsiteDonationProjectList />} />
                                <Route path="/dms/website_donation_projects/add" element={<WebsiteDonationProjectForm />} />
                                <Route path="/dms/website_donation_projects/edit/:id" element={<WebsiteDonationProjectForm />} />

                                <Route path="/dms/website_home_hero/list" element={<WebsiteHomeHeroList />} />
                                <Route path="/dms/website_home_hero/add" element={<WebsiteHomeHeroForm />} />
                                <Route path="/dms/website_home_hero/edit/:id" element={<WebsiteHomeHeroForm />} />

                                {/* Bank Statements & Existing Reconciliation */}
                                <Route path="/dms/reconciliation/list" element={<ReconciliationList />} />
                                <Route path="/dms/reconciliation/add" element={<ReconciliationAdd />} />
                                <Route path="/dms/reconciliation/view/:id" element={<ReconciliationView />} />
                                <Route path="/dms/reconciliation-workbench" element={<ReconciliationWorkbench />} />
                                <Route path="/dms/reconciliation/workbench" element={<ReconciliationWorkbench />} />

                                {/* Reconciliation Agent (Full Width, Top Tabs, Main ERP Sidebar) */}
                                <Route path="/dms/reconciliation" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation/overview" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation/queue" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation/box-collections" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation-agent" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation-agent/overview" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation-agent/queue" element={<ReconciliationAgentModule />} />
                                <Route path="/dms/reconciliation-agent/box-collections" element={<ReconciliationAgentModule />} />

                                <Route path="/dms/donor-relationship/follow-ups" element={<FollowUpsList />} />
                                <Route path="/dms/donor-relationship/interactions" element={<InteractionsList />} />
                                <Route path="/dms/donor-relationship/add" element={<AddDonorInteraction />} />
                                <Route path="/dms/donor-relationship/overview" element={<DonorRelationshipManagementOverview />} />

                                {/* Tasks — flat routes for all users */}
                                <Route path="/tasks/list" element={<TasksPage />} />
                                <Route path="/tasks/add" element={<AddTask />} />
                                <Route path="/tasks/update/:id" element={<UpdateTask />} />
                                <Route path="/tasks/view/:id" element={<ViewTask />} />
                                {/* Subtask view: uses same ViewTask component; backend resolves subtask-{id} */}
                                <Route path="/tasks/view/subtask-:id" element={<ViewTask />} />
                                <Route path="/tasks/dashboard" element={<TaskReports />} />
                                <Route path="/tasks/reports" element={<Navigate to="/tasks/dashboard" replace />} />
                                <Route path="/tasks/receipt/:id" element={<TaskReceipt />} />

                                {/* Timesheets — employee work logs + manager dashboard */}
                                <Route path="/initiatives/dashboard" element={<InitiativesDashboard />} />
                                <Route path="/initiatives" element={<InitiativesPage />} />
                                <Route path="/timesheets/dashboard" element={<TimesheetsDashboard />} />
                                <Route path="/timesheets" element={<TimesheetsPage />} />

                                {/* Legacy issue entry points now use the unified request screens. */}
                                <Route path="/tickets/list" element={<Navigate to="/complaints/list" replace />} />
                                <Route path="/tickets/add" element={<Navigate to="/complaints/add?request=help" replace />} />
                                <Route path="/tickets/dashboard" element={<Navigate to="/complaints/list" replace />} />
                                <Route path="/tickets/reports" element={<Navigate to="/complaints/list" replace />} />

                                {/* Legacy help-request URLs redirect to the unified request routes. */}
                                <Route path="/tickets/update/:id" element={<LegacyTicketDetailRedirect destination="update" />} />
                                <Route path="/tickets/view/:id" element={<LegacyTicketDetailRedirect destination="view" />} />
                                <Route path="/tickets/receipt/:id" element={<LegacyTicketDetailRedirect destination="receipt" />} />

                                {/* Complaint cases */}
                                <Route path="/complaints/list" element={<ComplaintCasesPage complaintsOnly />} />
                                <Route path="/complaints/issues" element={<ComplaintCasesPage issuesOnly />} />
                                <Route path="/complaints/add" element={<AddComplaintCase />} />
                                <Route path="/complaints/view/:id" element={<ComplaintRequestView />} />
                                <Route path="/complaints/update/:id" element={<UpdateTicket />} />
                                <Route path="/complaints/receipt/:id" element={<TicketReceipt />} />
                                <Route path="/complaints/track" element={<TrackComplaintCase />} />
                              </Routes>
                            </main>
                          </div>
                      }
                    />
                        </Routes>
                      </div>
                    </InKindItemsProvider>
                  </SummaryProvider>
                </NotificationProvider>
                </OfflineProvider>
            </AuthProvider>
              </ThemeProvider>
              </NavigationHistoryProvider>
            </Router>
            <ToastContainer />
          </React.Fragment>
           );
};

export default App;