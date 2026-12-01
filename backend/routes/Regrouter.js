const express = require('express')
const router = express.Router()
const {registerPostData} = require('../controller/userRegisterController')
const{loginPostData, refreshTokenPostData, logoutPostData} =require('../controller/loginController')
const {empRegPostData} = require('../controller/govEmpRegController')
const authorizeRole = require('../middleware/authorizeRole')
const userUpload = require('../middleware/regMulter')
const profilePhotoUpload = require('../middleware/profilePhotoUpload')
const govEmpUpload = require('../middleware/govEmpMulter')
const issueUpload = require('../middleware/issueMulter')
const validateToken = require('../middleware/validateToken')
const { createIssue } = require('../controller/issueReportController')
const { fetchMyIssues } = require('../controller/fetchMyIssuesController')
const {
    getUserProfile,
    getUserProfileName,
    getUserProfilePhoto,
    updateUserProfile,
    changeUserPassword,
} = require('../controller/userProfileController')

router.route('/reg').post(
    userUpload.fields([
        { name: 'profilepic', maxCount: 1 },
        { name: 'idproof', maxCount: 1 },
    ]),
    registerPostData
)
router.route('/employeereg').post( govEmpUpload.fields([
        { name: 'idproof', maxCount: 1 },
    ]),

    empRegPostData)
router.route('/login').post(loginPostData)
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
    validateToken,
    issueUpload.array('images', 5),
    createIssue
)
router.route("/myissues").get(validateToken, fetchMyIssues);
router.route('')


module.exports = router
