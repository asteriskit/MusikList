import { pool } from "../src/server/auth.js";
import { getPublicHome } from "../src/server/public-data.js";
import { getSiteConfig } from "../src/server/site-config.js";
export default async function handler(request,response){
 if(request.method!=="GET"){response.setHeader("Allow","GET");return response.status(405).json({error:"Method not allowed"});}
 response.setHeader("Cache-Control","public, max-age=5, s-maxage=15, stale-while-revalidate=60");
 try{const [home,config]=await Promise.all([getPublicHome(pool),getSiteConfig(pool)]);return response.status(200).json({...home,config});}
 catch(error){console.error("[public-home] read failed",{message:error?.message});return response.status(503).json({error:"Não foi possível carregar a página inicial."});}
}