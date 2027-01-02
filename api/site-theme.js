import { pool } from "../src/server/auth.js";
import { getSiteConfig } from "../src/server/site-config.js";
export default async function handler(request,response){
 if(request.method!=="GET"){response.setHeader("Allow","GET");return response.status(405).json({error:"Method not allowed"});}
 response.setHeader("Cache-Control","public, max-age=5, s-maxage=15, stale-while-revalidate=60");
 try{const config=await getSiteConfig(pool);return response.status(200).json({cores:config.cores});}
 catch(error){console.error("[site-theme] read failed",{message:error?.message});return response.status(200).json({cores:{primaria:"#102d25",secundaria:"#315c49",fundo:"#f5f4ef",destaque:"#c7a96b",texto:"#173b30"}});}
}