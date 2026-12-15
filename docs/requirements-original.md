# **Instagram Clone – Functional and Non-Functional Requirements**

**Project Description:** Develop a social media application similar to Instagram where users can create accounts, log in, manage profiles, upload and share photos, interact with other users' posts, follow accounts, and view social engagement statistics. Photos and other media will be stored in cloud storage.

The requirements are divided into two main categories: Functional Requirements and Non-Functional Requirements.

# **1. Functional Requirements**

Functional requirements describe what the system must be able to do.

## **A. User Authentication and Account Management**

1. The system shall allow users to create new accounts.
2. The system shall allow users to log in using their email/username and password.
3. The system shall allow users to log out securely.
4. The system shall allow users to reset forgotten passwords.
5. The system shall allow users to update their account information.
6. The system shall verify user email addresses during registration.
7. The system shall prevent users from registering with an already existing email or username.
8. The system shall allow users to deactivate or delete their accounts.

## **B. User Profile Management**

1. The system shall allow users to create personal profiles.
2. The system shall allow users to upload and change profile pictures.
3. The system shall allow users to add their full name.
4. The system shall allow users to add a username.
5. The system shall allow users to write a profile biography.
6. The system shall display the total number of posts.
7. The system shall display the total number of followers.
8. The system shall display the total number of following accounts.
9. The system shall allow users to edit their profile information.
10. The system shall allow users to view other users' profiles.

## **C. Photo and Post Management**

1. The system shall allow users to upload photos.
2. The system shall allow users to upload multiple photos in one post.
3. The system shall allow users to add captions to their photos.
4. The system shall allow users to edit post captions.
5. The system shall allow users to delete their posts.
6. The system shall display uploaded photos on user profiles.
7. The system shall display the date and time when posts were published.
8. The system shall allow users to view posts from other accounts.
9. The system shall allow users to upload photos from mobile and desktop devices.
10. The system shall store uploaded photos in cloud storage.

## **D. Likes and Comments**

1. The system shall allow users to like posts.
2. The system shall allow users to unlike posts.
3. The system shall display the total number of likes on each post.
4. The system shall allow users to comment on posts.
5. The system shall allow users to delete their own comments.
6. The system shall display comments under each post.
7. The system shall allow users to view all comments on a post.
8. The system shall allow post owners to manage inappropriate comments.

## **E. Follow and Unfollow System**

1. The system shall allow users to follow other users.
2. The system shall allow users to unfollow other users.
3. The system shall display the total number of followers.
4. The system shall display the total number of following accounts.
5. The system shall allow users to view their followers.
6. The system shall allow users to view accounts they are following.
7. The system shall prevent users from following themselves.
8. The system shall prevent duplicate follow requests.

## **F. Repost and Share Features**

1. The system shall allow users to repost other users' posts.
2. The system shall allow users to remove their reposts.
3. The system shall allow users to share posts with other users.
4. The system shall allow users to copy post links.
5. The system shall display reposted content on the user's profile.
6. The system shall maintain the original author's information when a post is reposted.

## **G. Home Feed and Content Discovery**

1. The system shall display posts from accounts a user follows.
2. The system shall display the latest posts in the home feed.
3. The system shall allow users to refresh their feeds.
4. The system shall allow users to search for other users.
5. The system shall allow users to search for posts and usernames.
6. The system shall display suggested accounts to follow.
7. The system shall allow users to open posts and view their details.

## **H. Notifications**

1. The system shall notify users when someone follows them.
2. The system shall notify users when someone likes their posts.
3. The system shall notify users when someone comments on their posts.
4. The system shall notify users when someone reposts their posts.
5. The system shall allow users to view their notifications.
6. The system shall allow users to mark notifications as read.

## **I. Cloud Storage and Media Management**

1. The system shall upload photos to cloud storage.
2. The system shall store photo URLs and related information in the database.
3. The system shall retrieve photos from cloud storage when needed.
4. The system shall allow users to delete uploaded photos.
5. The system shall automatically optimize uploaded images.
6. The system shall support image formats such as JPG, JPEG, PNG and WebP.
7. The system shall restrict unsupported file formats.
8. The system shall limit maximum image upload sizes.

# **2. Non-Functional Requirements**

Non-functional requirements describe how the system should perform and the quality standards it must meet.

| Category        | Requirements                                                                              |
| --------------- | ----------------------------------------------------------------------------------------- |
| Performance     | Pages and posts should load quickly, preferably within 3 seconds under normal conditions. |
| Security        | Passwords must be securely hashed and protected.                                          |
| Authentication  | Only authenticated users should access protected account features.                        |
| Scalability     | The system should support an increasing number of users and uploaded photos.              |
| Availability    | The system should remain accessible with minimal downtime.                                |
| Reliability     | User information, posts, comments and likes should be stored accurately.                  |
| Usability       | The interface should be simple, clear and easy to navigate.                               |
| Compatibility   | The application should work on Chrome, Edge, Firefox and Safari.                          |
| Responsiveness  | The application should work on desktop, tablet and mobile devices.                        |
| Maintainability | The source code should be organized and easy to update.                                   |
| Data Backup     | The system should support regular database backups.                                       |
| Privacy         | Users should have control over their account visibility and personal information.         |
| Cloud Storage   | Uploaded photos should be stored securely in cloud infrastructure.                        |
| Data Integrity  | The system should prevent duplicate likes, follows and invalid records.                   |

# **3. Recommended Technology Stack**

For this project, I recommend the following technologies:

[React Logo, Interactive, JavaScript, Web Development, Library PNG](https://images.openai.com/static-rsc-4/Fl2k_M2MV9G60-G7WybCJohvSsz5vwqQsQppvr32F68EV081GHJtW9RJC9qzUmIyqYoKRib8QukYMDHeoi9S68vPmo6QWCkUSZ04wokMQon4iVyQtTjASZavNLZps_OHoxGIXYHG61QQxMlUTbtbDTcfPlPzUqtZndtSvw9CQCM?purpose=inline)

**Frontend: React.js**

Build the user interface, profiles, feeds and interactions.

[Order in which task execute when we compte i/o operation, event loop, timers, microtasks and why in Nodejs? | by Himanshu Joshi | Medium](https://images.openai.com/static-rsc-4/3ZGTUp11PWBfUHIonXeo3ReQPu2wc9Rk02B_mv-v0080lppLxJxrAEzICP3DK25FK4A6jYWAozI_Jyqo-hjtg7KltI9jQ2i9Qix9w8XWz-W-HgpyWTGmB873A-9dY3NTgbFi-_7Tv8VJ0U5Z9PTqF-nWBLRQqzQVuOOxE-n2B9Y?purpose=inline)

**Backend: Node.js + Express.js**

Handle authentication, posts, comments, likes and APIs.

[PostgreSQL: Re: GUC flags](https://images.openai.com/static-rsc-4/tYM9k7ZsqTOZnRFn4YRgLAmPkpI9gfBEnrEqdv4H-U9dGKqEu-kXlYUaCIa4i1sBU4XehiMrj-Xg6mb10--iiswKea7Nrlw_0pwZo0fQkGzbuRmqzUHZjFEeST62wR3dXVkgB5WiAL2eMz5eizuwHA-RLh5hIGa0jC-UMulY4VA?purpose=inline)

**Database: PostgreSQL**

Store users, profiles, posts, followers, comments and likes.

[What are the pricing options for Cloudinary?](https://images.openai.com/static-rsc-4/OPbhFycGwlssoeEULXHIstrwsP_TeDKNX4ljDtTyGIaecXcmde0kf9YBV9xSAfGfZtXvftXhnVhczID0Tq56Zpl2pcrUl0XfTQQG0IxZ3fc4MDccWQA03dbRDqfYrKDUGosG8bKLhERnwNvl6ELc-V5KDmBE5UaFM61X3YF6S2o?purpose=inline)

**Cloud Storage: Cloudinary**

Store, optimize and deliver uploaded images.

[Experiences That Transform](https://images.openai.com/static-rsc-4/myo2axiZe0g04rcSMf3GdG1Z8uL6aw_7N_kzREIK6tShr9VVn0f2JiKA_patBt37bl8TYHcU70aoLTbWJ2MRUv2c8H82sWCVSZC2P3_pwUQUg_W5n3wZsWWC1awdU9IaSy3vF2rE9-PJj4_SBExITJEmUzGEh955lDyOGEomdE8?purpose=inline)

**Frontend Hosting: Vercel**

Deploy the React application online.

[Render (@render) on X](https://images.openai.com/static-rsc-4/wKuBY_zcf64ttGPyESpBDG-V490Hn_TYZxef8XfyIUzvVCvdQyPD3EOTN6TNBbfYxIQ4IqkuHN6S_Ny9KtN4LIRg8rb3ree1I49ipCrdmd6lynxIH_G3140PVipKe6t0NvzUKa1w-j4U-mWqY4kQHDgFUpmkdb54QobER7rsyw8?purpose=inline)

**Backend Hosting: Render**

Host the backend API and connect it to the database.

# **4. Main Database Tables**

The database should have the following tables:

| Table         | Purpose                                           |
| ------------- | ------------------------------------------------- |
| users         | Store registration and login information.         |
| profiles      | Store profile pictures, names and biographies.    |
| posts         | Store captions, post owners and image references. |
| post_images   | Store image URLs and post image details.          |
| likes         | Record which users liked which posts.             |
| comments      | Store comments on posts.                          |
| follows       | Store follower and following relationships.       |
| reposts       | Record reposted content.                          |
| notifications | Store user notifications.                         |

**Important:** Actual photos should not be stored directly inside PostgreSQL. Store them in Cloudinary or another cloud storage service, then save their URLs and metadata in the database.

# **5. Main Application Pages**

These are the main pages you should develop:

[Login to Instagram](https://images.openai.com/static-rsc-4/mBVwtr2yxAZM-5E3H41Hqawv0a4VQiw5aSNYsoQKFK1IKGGUxfA2H5iP6fSNL_YMMU-E1Hhw6Efa67ftWAWITFmWFg2ZF-GhWle1CvfKqfj_jIOZYZNapLTvMgOlEeGyRdCt2qMc1n5UUuyTfUr5P9Xg9X8CJ9bfKYrE1Qnb2AQ?purpose=inline)

**1. Login and Registration**

Account creation, login, logout and password recovery.

[Instagram Home Screen - Re-design by Zydelo Inc. on Dribbble](https://images.openai.com/static-rsc-4/CkxpE_wz1j1NOFsAE-E6z0zvXXIapcoztHQ3msr28wUGwLEEIn_jm3jnrvA5A7ReaIHMp4GIowb3DM71SCPAdCdpTNrdnRfWVBhz88K8PXrMB5H5SqqEgQU44RPkalQhdz1tCS-sQN3evACaaez7K433V-0iPZhnDtqE64xq5Xs?purpose=inline)

**2. Home Feed**

Display posts, likes, comments and reposts.

[Instagram Desktop – Profile 🙃 by Jean Delbrel on Dribbble](https://images.openai.com/static-rsc-4/9rTgDhSdtXBIfC3yVyAkd1FifWDYClDZTQe8h6d3oqccVt1m4s0xetF2MsqiOSBmUjYXfoOUMirnFVELTeYYc4KKGeJOLvx11IK0Pt6yLHIYWMZeGwbn4E2iu6bcemRVRf5GiHaAbC0u12nGLwSmO_MsWBrVqRIcNK8vqH2S9zI?purpose=inline)

**3. User Profile**

Profile picture, biography, followers, following and posts.

[\[Easy,Free\] Upload Reels on Instagram from PC](https://images.openai.com/static-rsc-4/rccE7JN4qJOiKXS95DbQXSmIUcrfSj0AAH3AKWr5ZIQFYpd4yLkMWrtY79Z8pwstN1Oyy5gGl8BBH4HRAvsJ598CTruT7DApail4nC_VwRgCdAEs_c9ufabJ_ACmkSwxTh1W88Ej3pblGZ16xu3woh83KaZiZVvPOGKDgduHcok?purpose=inline)

**4. Create Post**

Upload photos, write captions and publish posts.

[How to Get on the Instagram Explore Page 2025 | Sprout Social](https://images.openai.com/static-rsc-4/tYA0WYL6AHG66MIjquiHaiRZkG1EPHaoR8oJlP7B_IfsxCSyWt19hTpYw7MEbXais1Zmv1NFwmGnYH-vdRhHx4FVhfiSDxxm9X9eAU_BpbSwovxhHuardosF_q6sFlyKDB6R5mZ6fXKoAGJ8sQP_R7QHs-FenuiUUmCrNnHSOFc?purpose=inline)

**5. Explore and Search**

Find users and discover posts.

[Instagram cria "alerta de instabilidade" para avisar sobre quedas da rede - Canaltech](https://images.openai.com/static-rsc-4/iWaEO1lolNwf_XCMl0aaH9oxmP-mYUWHv9cDNt4dTUChaLwVV7aqA37kTD0bO9XsHjVLbyy05YAR0zKIdYYt7ovhxTn8O_gJ7ee0WV6ucZqfX9zjDLrDViAvCComCQ7MWxvIPgwsV4dFlQ0Cxaka5ZpVofgwPfpAYOi25YoKfjY?purpose=inline)

**6. Notifications**

Display likes, comments, follows and repost activities.

# **6. Recommended Development Phases**

To avoid building everything at once, divide the project into phases.

| Phase   | Development tasks                           |
| ------- | ------------------------------------------- |
| Phase 1 | Project setup, database and authentication. |
| Phase 2 | User profiles and profile editing.          |
| Phase 3 | Photo uploads and cloud storage.            |
| Phase 4 | Home feed, likes and comments.              |
| Phase 5 | Followers, following and reposts.           |
| Phase 6 | Search and notifications.                   |
| Phase 7 | Security, testing and deployment.           |

# **7. Additional Features to Consider**

These features can make the application closer to a complete Instagram-style platform:

- Private and public accounts.
- Follow requests and approval for private accounts.
- Save/bookmark posts.
- Direct messaging between users.
- Story uploads that disappear after 24 hours.
- Report and block users.
- Account verification.
- Admin dashboard for managing users and reported content.
- Real-time notifications.

**My recommendation:** Start with the core Instagram experience: registration, login, profiles, photo uploads, cloud storage, feeds, likes, comments, followers, following and reposts. Add stories and messaging after the core application works.

This will give you a solid, demonstrable social media application rather than just a static design.