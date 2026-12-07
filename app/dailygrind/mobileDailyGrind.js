/*Mahika Bagri*/
/*August 10 2026*/

import Link from "next/link"; 

export default function MobileEntry() { 
  return ( 
    <div className="h-full w-full flex justify-center overflow-y-auto overflow-x-hidden"> 
      
      <div className="relative h-full" style={{ width: "365px" }} > 
        <img 
          src="/DailyGrindMobile.png" 
          alt="Portfolio Entrance" 
          className="w-full max-h-none block" 
          style={{ width: "365px" }}
          priority 
        /> 
      </div>

    </div> 
  ); 
}
