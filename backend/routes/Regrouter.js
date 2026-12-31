const express = require('express')
const router = express.Router()
const { checkSessionOrigin } = require("../utils/refreshCookie")
const { requestTiming, measureUpload } = require("../utils/requestTiming")
const { notifyAfterResponse } = require("../utils/notificationQueue")
const User = require("../models/userModel")
const Employee = require("../models/govEmployeeModel")
const Issue = require("../models/issueReport")
const {registerPostData} = require('../controller/userRegisterController')
const{loginPostData, refreshTokenPostData, logoutPostData} =require('../controller/loginController')
const { googleLogin } = require('../controller/googleAuthController')
const { completeUserProfile } = require('../controller/completeUserProfileController')
const {empRegPostData} = require('../controller/govEmpRegController')
const authorizeRole = require('../middleware/authorizeRole')
const userUpload = require('../middleware/regMulter')
const profilePhotoUpload = require('../middleware/profilePhotoUpload')
const employeeProfilePhotoUpload = require('../middleware/employeeProfilePhotoUpload')
const govEmpUpload = require('../middleware/govEmpMulter')
const issueUpload = require('../middleware/issueMulter')
const validateToken = require('../middleware/validateToken')
const { createIssue } = require('../controller/issueReportController')
const { fetchMyIssues } = require('../controller/fetchMyIssuesController')
router.use(require("../utils/testEmailRoutes"));
const {
    getEmployeeDashboard,
    getAssignedIssues,
    getUnassignedIssues,
    claimIssue,
    unassignIssue,
    updateAssignedIssue,
} = require('../controller/employeeIssueController')
const {
    getEmployeeProfile,
    getEmployeeProfilePhoto,
    updateEmployeeProfilePhoto,
    updateEmployeeProfile,
    changeEmployeePassword,
} = require('../controller/employeeProfileController')
const {
    getUserProfile,
    getUserProfileName,
    getUserProfilePhoto,
    updateUserProfile,
    changeUserPassword,
} = require('../controller/userProfileController')
const { getIssueRoutingMetadata } = require('../config/issueRouting')

router.route('/metadata/issue-routing').get((req, res) => {
    return res.status(200).json(getIssueRoutingMetadata())
})

router.route('/reg').post(
    requestTiming,
    notifyAfterResponse(User),
    measureUpload(userUpload.fields([
        { name: 'profilepic', maxCount: 1 },
        { name: 'idproof', maxCount: 1 },
    ])),
    registerPostData
)
router.route('/employeereg').post(
    requestTiming,
    notifyAfterResponse(Employee),
    measureUpload(govEmpUpload.fields([
        { name: 'profilepic', maxCount: 1 },
        { name: 'idproof', maxCount: 1 },
    ])),
    empRegPostData)
router.post(['/login', '/google-login', '/refresh', '/logout'], checkSessionOrigin)
router.route('/login').post(loginPostData)
router.route('/google-login').post(requestTiming, notifyAfterResponse(User), googleLogin)
router.route('/userprofile/complete').post(
    requestTiming,
    validateToken,
    authorizeRole('USER'),
    completeUserProfile
)
router.route('/refresh').post(refreshTokenPostData)
router.route('/logout').post(logoutPostData)
router.route('/userprofile/name').get(validateToken, authorizeRole('USER'), getUserProfileName)
router.route('/userprofile').get(validateToken, authorizeRole('USER'), getUserProfile)
router.route('/userprofile/photo').get(validateToken, authorizeRole('USER'), getUserProfilePhoto)
router.route('/userprofile').patch(
    validateToken,
    authorizeRole('USER'),
    profilePhotoUpload.single('profilepic'),
    updateUserProfile
)
router.route('/userprofile/password').patch(
    validateToken,
    authorizeRole('USER'),
    changeUserPassword
)
router.route('/report').post(
    requestTiming,
    validateToken,
    authorizeRole('USER'),
    notifyAfterResponse(Issue),
    measureUpload(issueUpload.array('images', 5)),
    createIssue
)
router.route("/myissues").get(validateToken, authorizeRole('USER'), fetchMyIssues);
router.use(
    '/admin',
    validateToken,
    authorizeRole('ADMIN', 'SUPER_ADMIN'),
    require('./adminRoutes')
)
router.route('/employee/dashboard').get(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    getEmployeeDashboard
)
router.route('/employee/issues/assigned').get(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    getAssignedIssues
)
router.route('/employee/issues/unassigned').get(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    getUnassignedIssues
)
router.route('/employee/issues/:issueId/claim').post(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    claimIssue
)
router.route('/employee/issues/:issueId/unassign').post(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    unassignIssue
)
router.route('/employee/issues/:issueId/status').patch(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    updateAssignedIssue
)
router.route('/employee/profile').get(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    getEmployeeProfile
)
router.route('/employee/profile/photo').get(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    getEmployeeProfilePhoto
)
router.route('/employee/profile/photo').patch(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    employeeProfilePhotoUpload.single('profilepic'),
    updateEmployeeProfilePhoto
)
router.route('/employee/profile').patch(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    updateEmployeeProfile
)
router.route('/employee/profile/password').patch(
    validateToken,
    authorizeRole('GOVERNMENT_EMPLOYEE'),
    changeEmployeePassword
)


module.exports = router
