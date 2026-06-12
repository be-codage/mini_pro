import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import incidentsRouter from "./incidents";
import alertsRouter from "./alerts";
import reportsRouter from "./reports";
import messagesRouter from "./messages";
import surveillanceRouter from "./surveillance";
import dashboardRouter from "./dashboard";
import usersRouter from "./users";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(incidentsRouter);
router.use(alertsRouter);
router.use(reportsRouter);
router.use(messagesRouter);
router.use(surveillanceRouter);
router.use(dashboardRouter);
router.use(usersRouter);

export default router;
