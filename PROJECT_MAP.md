# PROJECT_MAP · 启禾社区

> 每个文件/模块负责什么。**新增或改动文件时同步更新这里。**
>
> 不收录 `src/components/ui/`（51 个 shadcn/ui 生成的基础组件，用途见其官方文档）。
> 括号里的数字是行数，`⚠️` 标记超过 200 行、按规范应该拆分的文件。

## 技术栈速览

React 18 + TypeScript + Vite + Tailwind + shadcn/ui ｜ 后端 Supabase（Postgres + Auth + Storage + Edge Functions）｜ 部署 Vercel（推 main 自动部署）

---

## 一、入口与路由

| 文件 | 职责 |
|---|---|
| `index.html` | HTML 骨架。标签页标题、favicon、分享用的 og/twitter 元信息。另外用 `rel=preload`+`onload` **异步挂载 `/fonts.css`** —— 字体声明有 90KB（gzip），跟主 CSS 一起打包会阻塞首屏，而真正的样式才 20KB 出头 |
| `src/main.tsx` (19) | 应用挂载点 |
| `src/App.tsx` (44) | 顶层组件，套各种 Context Provider。路由区包了 `Suspense` —— 懒加载的页面加载中没有内容可渲染，没有兜底会直接抛错 |
| `src/routes.tsx` (76) | 全部路由表。**后台、投稿编辑、个人中心等 10 个页面用 `lazy()` 按需加载**，访客看案例时不必下载 Excel 导出库和富文本编辑器；首屏下载从 897KB 降到 304KB（gzip）。留在主包里的是访客进来就可能看的那些——分享链接直接落在详情页上，懒加载会多一次往返 |
| `src/index.css` (465) ⚠️ | 全局样式与设计变量（品牌色、字体、动效）。字体栈统一定义成 `--font-sans/-display/-mono` 三个变量，`tailwind.config.js` 和本文件所有规则都引用它们，**不要再写死 font-family** |
| `public/fonts.css` (1200) | **字体 @font-face 声明**。放 `public/` 不走打包，由 `index.html` 异步加载。中文按 Unicode 区段切成 101 片带 `unicode-range`，浏览器只下载页面里真正出现的那几片。**中文只打包标题用的思源宋体**，正文走系统字——实测正文字体占用户下载量的 88%，收益却远不如标题 |

## 二、页面 `src/pages/`

| 文件 | 职责 |
|---|---|
| `HomePage.tsx` (13) | 首页，只做拼装 |
| `CasesPage.tsx` (189) | 案例列表 |
| `CaseDetailPage.tsx` (164) | 案例详情 |
| `CaseEditorPage.tsx` (379) ⚠️ | 案例编辑器页 |
| `ProjectsPage.tsx` (187) | 项目库列表 |
| `ProjectDetailPage.tsx` (334) ⚠️ | 项目详情，含付费内容解锁判断 |
| `EventsPage.tsx` (311) ⚠️ | 活动（城市组局）列表 + 日历视图 |
| `DiscussPage.tsx` | 「交流与连接」页面：交流讨论分类/搜索/排序/分页，另有成员匹配页签；帖子仍走原审核流程 |
| `community/CommunityConnections.tsx` | 成员连接档案、隐私开关、真实候选推荐、申请与连接状态、联系方式授权和通知 |
| `EventDetailPage.tsx` | 活动详情与报名；支持游客直填、微信 OAuth、活动自定义问题 |
| `ToolsPage.tsx` (38) | 工具页外壳 |
| `ProfilePage.tsx` (380) ⚠️ | 个人中心。容器用 `mx-auto max-w-7xl px-4 md:px-8`，**和项目库/工具/案例/活动保持一致**——页面间左边界不一致，来回切换整页会横向跳。左栏：身份名片 → 我的等级 → 经验值规则 → 快捷入口；右栏：我的投稿 → 我报名的活动。等级信息只在左栏出现一次（原先左右各一份） |
| `ProfileImageProviderPage.tsx` (35) | 个人生图 API 配置页外壳 |
| `SubmitCasePage.tsx` (50) | 用户投稿案例。壳在 `SubmissionForm`，这里只管「分类」字段 |
| `SubmitDiscussPostPage.tsx` ⚠️ | 发帖。**没有复用 `SubmissionForm`**（那个外壳固定带摘要、封面、富文本正文，帖子都不需要），所以投稿相关的改动必须两边同步——漏掉这里的话案例能用、帖子不能用 |
| `SubmitProjectPage.tsx` (100) | 用户投稿项目。外链必填并校验 http(s)，场景/成熟度必选，不开放传视频 |
| `BenefitsPage.tsx` (180) | 会员权益 |
| `BusinessCoopPage.tsx` | 商务与合作 |
| `LoginPage.tsx` (152) | 登录 / 注册 |
| `AdminPage.tsx` (107) | 后台管理外壳，负责分栏切换 |
| `components/admin/AdminCommunity.tsx` | 社区真实运营统计、举报处理、隐藏/恢复帖子及暂停成员匹配 |
| `TermsPage.tsx` (36) / `PrivacyPage.tsx` (36) | 服务条款 / 隐私政策 |
| `NotFound.tsx` | 404 |

## 三、布局 `src/components/layouts/`

| 文件 | 职责 |
|---|---|
| `MainLayout.tsx` (23) | 页面外框：Header + 内容 + Footer |
| `Header.tsx` (249) ⚠️ | 顶部导航。品牌标识、导航项、语言切换、登录态菜单；缓存同一用户的展示姓名与头像地址，资料请求时可先显示，权限仍以实时资料为准 |
| `Footer.tsx` (70) | 页脚 |

## 四、首页专用 `src/components/home/`

| 文件 | 职责 |
|---|---|
| `FlowingHero.tsx` (147) | 首屏大标题区。保留文案与网络图的入场动画，网络图挂载即播放、文案有缓存或数据时立即播放；缓存上次后台文案供刷新先显，再以最新数据覆盖 |
| `CommunityNetwork.tsx` (254) ⚠️ | 首屏右侧星座网络图（Canvas 绘制 + GSAP 视差） |
| `HomeSections.tsx` (172) | 首页下方各内容板块 |

## 五、通用组件 `src/components/common/`

| 文件 | 职责 |
|---|---|
| `SubmitTabs.tsx` (50) | 投稿类型切换条 + 各类型的标签/路径映射，三处共用 |
| `SubmissionForm.tsx` (300) ⚠️ | **投稿表单公共外壳（案例与项目支持 Markdown/Word 正文导入）**:登录判断、本地草稿、公共字段、提交与重投。**只有案例和项目两个投稿页复用它——帖子投稿页是另写的一套**,改投稿逻辑时两边都要动,只改这里会漏掉帖子。`?resubmit=` 改已有投稿,`?target=` 申请修改已发布内容(预填读正式表;读不到就拦住不让提交,空表单一交会把线上内容清空)。草稿按场景分 key,申请修改时不恢复草稿。提交前用 `secretScan` 查一遍密钥,**只提醒不拦截**(误判时不能让人发不出去)|
| `profile/MySubmissions.tsx` (210) | 个人中心「我的投稿」。两个页签:**投稿记录**和**草稿箱**——草稿不是「在排队等审核」的东西,混在一起会让人误会。待审和已退回都能改(待审改的是同一条记录,管理员永远审最后一版);已发布的可「申请修改」;**撤回=收进草稿箱不是删除** |
| `BrandMark.tsx` (75) | **品牌标识 SVG**。与 `public/favicon.svg` 同源，改动需两边同步 |
| `PageMeta.tsx` (22) | 逐页设置标题等元信息 |
| `RouteFallback.tsx` (20) | 懒加载页面下载中的骨架占位。刻意做得轻——这一屏通常只有几百毫秒，放转圈反而显得卡 |
| `AppErrorFallback.tsx` (45) | **整站崩溃时的兜底页**。挂在 Router 与 I18nProvider 之外，所以不能用 Link、也拿不到 `t()`，文案中英并列硬写 |
| `RouteGuard.tsx` (67) | 路由守卫，拦截未登录/无权限访问 |
| `AIAssistant.tsx` (226) ⚠️ | 前台 AI 助手浮窗 |
| `CommentsSection.tsx` (46) | 评论区 |
| `ShareDialog.tsx` (81) | 分享弹窗 |
| `ChapterToc.tsx` | 案例与项目的可收起正文目录，随滚动高亮并标记锁定章节 |
| `DocumentReadingLayout.tsx` | 案例和项目共用的单目录阅读布局 |
| `SubmissionWritingWorkspace.tsx` | 案例和项目投稿表单的全屏正文编辑入口 |
| `AdminWritingDialog.tsx` | 后台新增和编辑案例、项目默认进入的全屏工作区，含目录、内容设置和保存工具栏 |
| `DocumentBody.tsx` | 渲染已清洗的正文，提供表格横向滚动、图片放大和代码块操作 |
| `AnimatedDialog.tsx` (86) | 带动效的弹窗容器 |
| `ShimmerEmptyState.tsx` (56) | 空状态占位 |
| `FileUploadField.tsx` (111) | 文件上传表单项 |
| `IntersectObserver.tsx` (22) | 滚动进入视口的监听封装 |
| `PetWidget.tsx` (95) | 可拖拽的页面宠物挂件 |

## 六、内容卡片 `src/components/cards/`

| 文件 | 职责 |
|---|---|
| `CaseCard.tsx` (116) / `ProjectCard.tsx` (153) / `EventCard.tsx` (106) | 三类内容的列表卡片 |
| `MediaFrame.tsx` (47) | 卡片里的图片/视频容器 |
| `CaseVideoFrame.tsx` | 首页与案例列表的视频封面、首帧预览与点按播放 |
| `InteractionButton.tsx` (88) | 点赞/收藏等交互按钮 |

## 七、编辑器 `src/components/editor/`

沉浸式写作模式。

| 文件 | 职责 |
|---|---|
| `ImmersiveEditor.tsx` (212) ⚠️ | 编辑器主体，支持 h1–h6 以及粘贴、编辑带合并单元格的正文表格 |
| `FormattingToolbar.tsx` | 共用正文编辑器顶部工具栏，包含字体、标题、段落、插入和随选区显示的表格、图片操作 |
| `ChapterHeading.ts` (30) | 让标题保住 `data-ch` 属性。ProseMirror 只保留声明过的属性，不声明会被丢掉 |
| `EditorToolbar.tsx` (107) | 顶部工具栏 |
| `BubbleMenu.tsx` (173) | 选中文字时浮出的气泡菜单。含「设为提示词」按钮（选中即见，比斜杠命令好找），可再点取消 |
| `SlashCommand.tsx` (96) | 斜杠命令菜单 |
| `PublishPanel.tsx` (128) | 发布设置面板 |
| `EditorPreview.tsx` | 预览模式 |

## 八、工具与活动 `src/components/tools/`、`events/`

| 文件 | 职责 |
|---|---|
| `tools/PromptCaseLibrary.tsx` (271) ⚠️ | 提示词案例库列表 + 筛选 |
| `tools/AiToolGrid.tsx` (97) | 收录的站外 AI 工具卡片墙，按分类筛选，新标签页跳转 |
| `tools/PromptCaseDetail.tsx` (445) ⚠️ | 案例详情 + 调用生图 |
| `events/EventCalendar.tsx` (162) | 活动日历视图 |
| `profile/UserImageProviderConfig.tsx` (568) ⚠️ | 用户自配生图 API（含 Vault 密钥存取） |

## 九、后台管理 `src/components/admin/`

| 文件 | 职责 |
|---|---|
| `AdminContentHub.tsx` (129) | 内容管理总入口，分发到下面各模块 板块和编辑目标保留在网址中。 |
| `AdminCases.tsx` (365) ⚠️ / `AdminCaseFilters.tsx` (120) | 案例管理 / 案例筛选维度管理；支持批量修改分类、置顶、首页展示与确认删除 |
| `AdminProjects.tsx` (398) ⚠️ / `AdminProjectFilters.tsx` (152) | 项目管理 / 项目筛选维度管理 |
| `PreviewChapterPicker.tsx` (72) | 付费项目的「免费试看章节」勾选框，读编辑器里的实时正文 |
| `AdminEvents.tsx` | 活动管理、报名问题配置、报名名单实时查看与导出 / `AdminEventFilters.tsx` 管理活动筛选维度 |
| `AdminPromptCases.tsx` (255) ⚠️ / `AdminPromptCaseFilters.tsx` (139) | 提示词案例管理 / 其筛选维度管理 |
| `AdminAccounts.tsx` (266) ⚠️ | 用户账号管理 |
| `AdminBenefits.tsx` (215) ⚠️ | 会员权益配置 |
| `AdminBusinessCoop.tsx` (154) | 商务合作页配置 |
| `AdminSiteSettings.tsx` (161) | 站点设置（品牌名、导航文案、模块开关） |
| `AdminCopywriting.tsx` (43) | 文案管理 |
| `AdminContent.tsx` (99) | 通用内容编辑 |
| `AdminAssistant.tsx` (157) | AI 助手配置 |
| `AdminAiTools.tsx` (201) ⚠️ | AI 工具收录的增删改（名称 / 简介 / 网址 / 封面 / 分类 / 排序 / 上下架） |
| `AdminSubmissions.tsx` (145) | **投稿审核**：预览、通过（落地到正式表）、驳回填理由 |
| `NumberField.tsx` (36) | 后台专用数字输入框 |

## 十、状态 `src/contexts/`

| 文件 | 职责 |
|---|---|
| `AuthContext.tsx` (154) | 登录态、用户资料、登录/登出 |
| `SiteSettingsContext.tsx` (164) | 站点设置（品牌名、导航文案、模块可见性） |
| `SiteContentContext.tsx` (58) | 站点文案内容 |
| `I18nContext.tsx` (45) | 中英切换，提供 `t()` |
| `AIAssistantContext.tsx` (27) | AI 助手开关状态 |

## 十一、工具函数 `src/lib/`

| 文件 | 职责 |
|---|---|
| `api.ts` | 所有 Supabase 数据读写集中在这里；活动报名 RPC、微信 OAuth、报名名单读取也在此处 |
| `documentImport.ts` (507) ⚠️ | 导入 Word/PDF/Excel 转正文（用到 pdfjs、xlsx） |
| `sse.ts` (108) | SSE 流式响应处理，用于 AI 对话逐字输出 |
| `useLocalDraft.ts` (118) | 草稿自动存本地，防止编辑丢失 后台启用页面隐藏时立即暂存。 |
| `contentHeadings.ts` (60) | 给正文标题注入 id，供章节目录跳转；h1/h2/h3 都算 |
| `chapters.ts` (88) | 章节永久编号：保存正文时盖 `data-ch`，供「免费试看章节」定位 |
| `editorImageExtension.ts` (113) / `videoExtension.ts` (99) | TipTap 图片 / 视频扩展 |
| `editorImageGalleryExtension.ts` | 识别飞书图库 HTML，保存图片组及列数，支持合并相邻图片和拆分图片组 |
| `promptBlockExtension.ts` (80) | **提示词块**。存成 `<div data-prompt>`，前台由 `useCodeCopy` 加复制按钮。单独立节点而不用代码块，是为了以后能给提示词加「一键运行」时和真正的代码区分开。取消时要先把选区撑满整个块再 lift，否则只会提出光标所在那一段 |
| `editorBlockCopy.ts` | 给编辑器里的代码和提示词块添加不入库的复制按钮 |
| `blockCopyButton.ts` | 编辑与阅读共用的块复制按钮及剪贴板反馈 |
| `editorSlashCommand.ts` (31) / `editorSlashItems.ts` (101) | 斜杠命令的机制与菜单项 |
| `iterator-polyfill.ts` (87) | 补 Iterator Helpers，解决 pdfjs 在旧运行时崩溃 |
| `submissionsApi.ts` (215) | **投稿与审核的所有读写**。单独成文件,不往 api.ts 里堆。`withdrawToDraft` 撤回=收进草稿箱;`submitDraft` 草稿重新投出;`fetchPublishedForEdit` 读**正式表**的当前内容用于「申请修改」预填——不能读当初那条投稿,发布后管理员可能改过,用旧数据填一提交就把管理员的修改覆盖了;`findPendingEditFor` 保证同一条内容只有一条待审修改申请 |
| `discussionApi.ts` | 讨论区帖子与评论的读写。帖子的**新增只能走审核函数**（表上没给任何人 INSERT）；删除走 `delete_my_discussion_post()` —— 直接 delete 会在投稿表里留下指向空目标的记录 |
| `communityConnectionsApi.ts` | 交流分类常量、成员档案/推荐/连接申请/通知/隐私联系方式与举报接口 |
| `aiToolsApi.ts` (52) | `ai_tools` 读写：前台只取已上架，后台取全部 |
| `assistantQa.ts` (100) | 助手固定问答的匹配：标题 > 标签 > 正文加权，再用二字片段重合打破平局 |
| `secretScan.ts` (84) | **扫描文本里疑似真实的 API 密钥**，用在投稿提交前。难点是压误报——站点内容本来就在讲 AI 工具，`sk-your-key` 这类示例必须放过，所以只认「够长 + 够随机 + 不含占位符字样」的 |
| `feedback.ts` (40) | **失败提示的统一出口**。把「加载失败」「操作失败」统一成「说清什么没出来 + 为什么 + 给重试按钮」。`t` 由调用方传入以跟随中英切换。**前台新增失败提示一律走这里**，后台暂未接入 |
| `utils.ts` (59) | 通用小函数（className 合并等） |

## 十二、Hooks `src/hooks/`

| 文件 | 职责 |
|---|---|
| `use-supabase-upload.ts` (197) | 文件上传到 Supabase Storage |
| `useReveal.ts` | **滚动进场动效**（GSAP）。容器拿 ref、子元素加 `data-reveal`。两档幅度：默认轻档给列表页，`bold` 档给首页。**触发器挂在每个元素自己身上**，挂容器的话容器一露头整组就播完了，等用户滚到卡片位置动画早结束。元素可用 `data-reveal-delay` / `data-reveal-y` 就地覆盖参数。异步内容要把加载状态传进 `deps`，否则挂载时扫 DOM 扫到空的 |
| `use-mobile.tsx` (19) | 判断是否移动端 |
| `use-debounce.ts` (15) | 防抖 |
| `use-go-back.ts` (17) | 返回上一页 |
| `useCodeCopy.ts` | 为已渲染的代码块和提示词块添加复制和换行工具栏 |

## 十三、类型与数据层

| 文件 | 职责 |
|---|---|
| `src/db/supabase.ts` (7) | Supabase 客户端实例 |
| `src/types/types.ts` (308) ⚠️ | 全站类型定义 |
| `src/types/index.ts` (6) | 类型统一导出 |
| `src/components/dropzone.tsx` (227) ⚠️ | 拖拽上传组件（位置偏了，建议移进 `common/`） |
| `src/services/` | **空目录**，只有 `.keep` |

## 十四、后端 `supabase/`

| 路径 | 职责 |
|---|---|
| `migrations/` | 数据库迁移脚本按编号顺序执行；00052 为交流与连接，00053–00055 为活动报名，00056 补齐项目表管理员写入权限 |
| `migrations/00052_community_connections.sql` | 讨论分类、互动计数与隐藏状态；成员连接档案、规则匹配 RPC、申请/屏蔽/反馈、联系方式授权、通知、举报与管理员统计。需 Supabase 项目持有人审阅并部署 |
| `migrations/00053_add_event_base_registered.sql` | 管理员维护活动基础报名人数；初始报名容量判断由后续迁移更新 |
| `migrations/00054_event_registration_forms_and_guest_signup.sql` | 活动报名问题配置、访客及登录用户共用的报名 RPC、微信号去重、同意记录、管理员导出视图权限与报名实时订阅 |
| `migrations/00055_event_registration_target_is_not_a_limit.sql` | 报名总数可超过目标人数；保留原报名校验并移除目标人数硬限制 |
| `migrations/00056_grant_admin_project_writes.sql` | 给 authenticated 角色项目表写权限；由现有管理员 RLS 策略继续限制为管理员 |
| `migrations/00039_…submissions.sql` | 投稿表 + RLS + `review_submission()` 审核落地函数 |
| `migrations/00040_…preview_chapters.sql` | `projects.preview_chapters` 列 + 重写 `get_project_content()`：目录全给、正文按章节切 |
| `migrations/00041_…intro_leak.sql` | 收紧「引言免费」：必须真的切出章节、且引言 ≤2000 字符，否则不给 |
| `migrations/00048_…draft_box.sql` | 投稿状态加 `draft`（草稿箱）+ 放宽作者的 UPDATE/DELETE 策略。撤回不再是删除 |
| `migrations/00049_…delete_own_post.sql` | 作者删帖函数。**已被 00050 取代**，00050 末尾会 DROP 掉它；留着是执行历史 |
| `migrations/00050_…delete_own_content.sql` | `delete_my_published_content(kind, id)`：作者删自己发布的案例/项目/帖子。归属以**投稿记录**为准（`cases.author` 只是展示名，不是用户 id），同时清掉投稿记录和点赞收藏（后者是弱关联无外键，不清就是孤儿行） |
| `migrations/00042_add_event_end_date.sql` | `events.event_end_date`；允许为空，必填在后台表单上强制 |
| `migrations/00043_add_business_posts.sql` | 帖子 + 评论两张表；改写 `review_submission()` 加显式分支与兜底报错 |
| `migrations/00044_add_business_post_images.sql` | 帖子加封面与配图列 |
| `migrations/00047_add_ai_tools.sql` | `ai_tools` 表 + RLS（公开读已上架 / 管理员全权）+ 首批 10 条收录 |
| `migrations/00045_rename_to_discussion.sql` | 「商务与合作」改为「分享讨论区」：表名/枚举值/设置键一起改，去掉分类 |
| `schema.sql` | 完整表结构快照 |
| `config.toml` | Supabase 本地配置 |
| `functions/ai-assistant` | AI 对话（流式） |
| `functions/generate-image` | 调用生图 API |
| `functions/set-image-provider` | 写入用户生图配置与 Vault 密钥 |
| `functions/text-translation` | 文本翻译 |
| `functions/admin-users` | 管理员操作用户（需 service_role） |

## 十五、静态资源与配置

| 路径 | 职责 |
|---|---|
| `public/favicon.svg` | 标签页图标（矢量，现代浏览器优先用） |
| `public/favicon.png` | 图标兜底 |
| `public/share-cover.png` | **分享卡片封面**（1200×588），由首屏截图裁切而来。`index.html` 的 `og:image` 指向它，换图要保持同名同尺寸 |
| `public/images/` | 站点图片 |
| `public/fonts/` | 自托管字体，144 个 woff2（4.6MB）。**必须自托管**：Google Fonts 的 CDN 在内地不可用，线上引用等于所有人加载失败 |
| `api/sitemap.ts` | **站点地图**。实时查库生成，列出固定页与每一篇案例/项目/活动；经 `vercel.json` 把 `/sitemap.xml` 重写过来。某张表读不到就跳过它，不让整个 sitemap 失败。需要与 share 相同的两个环境变量 |
| `public/robots.txt` | 抓取规则。放行内容页，挡掉后台/个人中心/投稿/登录，并指向 sitemap |
| `api/share.ts` | **详情页分享卡片 + 给搜索引擎的正文**。`/cases/:id`、`/projects/:id`、`/events/:id` 经 `vercel.json` 重写到这里，按 id 查库把标题/摘要/封面写进 HTML 的 meta，再返回完整单页应用。活动的描述会带上城市与时间，时间**必须按 Asia/Shanghai 格式化**——函数跑在 UTC 服务器上，直接取本地时间会差 8 小时。不按 UA 区分爬虫（微信抓取端与内置浏览器 UA 相同，认错会让真人白屏）。另外把正文写进 `<noscript>` 并附 JSON-LD —— 单页应用的 HTML 里 `#root` 是空的，百度不执行 JS 就读不到内容。**只有案例注入正文**：项目的正文被付费墙的列级权限挡着、活动没有正文字段，都只给标题摘要，不能漏付费内容给爬虫。注入位置在 `#root` 之后，**`#root` 必须保持为空**，React 挂载时会清空它。任何异常都退回默认 `index.html`。需要 Vercel 环境变量 `SUPABASE_URL`、`SUPABASE_ANON_KEY`（服务端读不到 `VITE_` 开头的） |
| `vercel.json` | Vercel 构建与 SPA 路由重写。**删了会构建失败**。详情页两条重写规则必须排在 `/(.*)` 兜底之前，否则不生效 |
| `vite.config.ts` / `tailwind.config.js` / `postcss.config.js` | 构建与样式配置 |
| `biome.json` | 代码格式化配置 |
| `.rules/` | `npm run lint` 调用的自定义检查。`check.sh` 跑 ast-grep 规则（本机没装会跳过而不是报错）；`testBuild.sh` 试跑一次构建，产物写到 `node_modules/.test-build`。**两个 .sh 需要可执行权限**，否则 lint 会报 Permission denied |
| `.env` | 环境变量，**已在 .gitignore 内**。`VITE_SUPABASE_URL` 必须指向 `https://rrotrtbhqthvfuteoryv.supabase.co`，别用秒哒的 `backend.appmiaoda.com`（见下方待办 7）|
| `.env.vercel` | 从 Vercel 拉下来的快照，**可能过期**，不要当作真实配置的依据 |

## 十六、文档与备份

| 路径 | 职责 |
|---|---|
| `README.md` | 项目说明 |
| `MIGRATION.md` | 从秒哒迁移到独立 Supabase 的记录 |
| `docs/prd.md` / `docs/DESIGN.md` | 产品需求 / 设计说明 |
| `backup/miaoda-export/` | 秒哒导出的原始业务数据，**只读留档** |

---

## 已知待办

1. **`src/lib/api.ts` 1099 行**，所有接口挤在一个文件里，最该按业务域拆成 `api/cases.ts`、`api/projects.ts` 等。
2. 十余个文件超过 200 行（上表 ⚠️），其中 `UserImageProviderConfig.tsx`(568)、`PromptCaseDetail.tsx`(445)、`AdminProjects.tsx`(391) 最值得优先拆。
3. `src/components/dropzone.tsx` 放在 `components/` 根目录，与其他组件的分类方式不一致。
4. `src/services/` 是空目录。
5. ~~Vercel GitHub 自动部署失效~~ —— 2026-09-23 已在 Vercel 重新授权 GitHub App 修复，推 main 会自动部署，无需手动发布。
6. ~~数据库迁移 `00030_fix_auth_uid_safe_uuid.sql` 未执行~~ —— **确认不需要执行，不要再去补**。

   该迁移想把 `auth.uid()` 改成遇到非法 UUID 时返回 NULL，针对的是秒哒时代自铸的 anon key：那把 key 的 JWT 里带 `sub: "anon"`，`auth.uid()` 会拿 `'anon'` 去 cast UUID 而报错（迁移 00022 的注释记录了这次事故）。
   迁移到独立 Supabase 后，用的是标准 anon key（payload 只有 `iss` / `ref` / `role`，**没有 `sub`**），`auth.uid()` 正常返回 NULL，问题不复存在。已用匿名身份实测 `user_image_providers`（策略含 `auth.uid()`）、`get_project_content`、`prompt_case_filters`，均正常无报错。
   改 `auth` schema 属于改 Supabase 托管对象，平台升级时可能被覆盖，不值得为一个不会发生的问题去冒险。

7. **本地 `.env` 容易指错后端**。`.env` 不在版本库里，2026-09-23 曾发现它还指向秒哒网关 `backend.appmiaoda.com`，而线上早已切到独立 Supabase `rrotrtbhqthvfuteoryv.supabase.co`——导致本地开发连的是旧库，新表全都读不到，很容易误判成功能坏了。
   `.env.vercel` 同样是过期快照，里面的 `VITE_SUPABASE_URL` 也还是秒哒的，**以 Vercel 后台的环境变量为准**。
   排查方法：`curl -s https://qihe.bj.cn/ | grep -o 'assets/index-[^"]*\.js'` 拿到产物名，再 `curl` 该文件搜 `supabase.co`，就能看到线上真正用的地址。

## 十七、AI 开发交接文档

| 路径 | 职责 |
|---|---|
| `AGENTS.md` | AI 开发协作约束与项目注意事项 |
| `PROJECT_CONTEXT.md` | 当前代码对应的产品、架构与业务流概览 |
| `PROJECT_PROGRESS.md` | 初始化结果、验证状态、问题与下一步 |
