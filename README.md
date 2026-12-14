# AutoPulse 汽车客户之声

[打开在线版](https://tdzr-lyh.github.io/autopulse-voc/)

浏览汽车评论的主题与情感分布，按主题、情感和关键词筛选，查看评论并导出 CSV。点击首页光环或向下滚动可以体验交互式粒子动画。

## 数据与分析

训练集包含 8,290 条评论和 9,947 条人工标注观点。另一数据源为 60 条无标签测试评论的预计算 DeepSeek-R1 8B 预测。评论编号已经重新分配，包含疑似联系方式的正文已遮蔽，统计保留对应标签。

数据源为 [CCF BDCI 2018 汽车行业用户观点主题及情感识别](https://www.datafountain.cn/competitions/310) 的[公开镜像](https://github.com/Spico197/car-senti/tree/a8e52f843340a3f750adb46c0fdbfae73c83a449/data)。车图为生成的界面示意图。

在线版的数据助手通过浏览器内的规则识别问题并计算统计、检索评论。新评论按分句匹配主题词与情感词，复杂否定、多义表达和反讽可能导致误判。访客输入仅在当前页面内处理。

## 本地运行

使用 Node.js 20 或更高版本。执行 `npm ci` 安装依赖，执行 `npm run dev` 启动开发服务器。执行 `npm run build` 生成 `docs`，GitHub Pages 从 main 分支的该目录发布。
