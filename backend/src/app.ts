import express from 'express'
import cors from 'cors'
import { ZodError } from 'zod'
import { env } from './config/env.js'
import { logger } from './utils/logger.js'
import { requestId } from './middleware/requestId.js'
import { meetingRouter } from './modules/meetings/router.js'
import { actionItemRouter } from './modules/actionItems/router.js'
import { knowledgeRouter } from './modules/knowledge/router.js'
export const app=express()
app.use(requestId,cors({origin:env.FRONTEND_URL}),express.json({limit:'5mb'}))
app.use((req,res,next)=>{const start=Date.now();res.on('finish',()=>logger.info('http_request',{requestId:res.locals.requestId,method:req.method,path:req.path,status:res.statusCode,latencyMs:Date.now()-start}));next()})
app.get('/api/health',(_req,res)=>res.json({success:true,data:{status:'ok'}}))
app.use('/api',meetingRouter)
app.use('/api/knowledge', knowledgeRouter)
app.use('/api/action-items', actionItemRouter)
app.use((err:Error & {statusCode?:number},_req:express.Request,res:express.Response,_next:express.NextFunction)=>{const status=err instanceof ZodError?400:err.statusCode??500;logger.error('request_failed',{requestId:res.locals.requestId,error:err.message});res.status(status).json({success:false,message:status<500?err.message:err.statusCode?err.message:'Request failed',...(err instanceof ZodError?{errors:err.issues.map(x=>({path:x.path,message:x.message}))}:{}),requestId:res.locals.requestId})})
