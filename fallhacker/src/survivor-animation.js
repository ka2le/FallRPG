// Authored body, hand and sword share one frame. Equipment only changes combat
// stats; it never changes the character's grip or substitutes a floating weapon.
export const SURVIVOR_SHEET = {
  columns:8, rows:6, height:78,
  // The generated sheet has uneven transparent padding. Register the pelvis
  // by view and the planted soles by action without rescaling individual frames.
  anchorsX:[110,111,105,99,91,85,77,70].map(x=>x/181),
  solesY:[178,175,167,156,143,134].map(y=>y/181),
};

// Dedicated gait: each direction has left contact, right passing, right contact,
// left passing. The old action sheet's two walk drawings repeat the leading leg.
export const SURVIVOR_WALK_SHEET={
  columns:4,rows:8,height:60,sourceCell:221.75,insetTop:16,extendBottom:10,
  headTop:[[41,42,41,42],[42,41,42,41],[41,41,41,43],[45,45,45,45],[44,44,44,44],[46,45,46,46],[44,43,43,42],[43,43,42,42]],
  headX:[[127.96,128.04,127.44,128.6],[126.99,126.47,126.39,126.82],[113.5,111.76,111.23,112.46],[110.7,108.45,109.7,108.94],[99.34,99.1,98.48,99.73],[101.63,101.78,99.56,102.31],[113.19,110.76,111.77,113.31],[129.71,126.34,127.7,129.97]],
};
const IDLE_HEAD_TOP=[65,65,65,67,67,66,66,66],IDLE_HEAD_X=[118.7,115.6,104.8,95.2,83.2,77.8,72.9,76.2];
const VIEW_ANGLE=Math.PI/4,TURN_MARGIN=Math.PI/30,PHASE_DISTANCE=18,STOP_GRACE=.07;
const view=angle=>((Math.round(angle/VIEW_ANGLE)%8)+8)%8;
const angleDistance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

export class SurvivorAnimation {
  sample(game) {
    const p=game.player;
    const time=game.time??0;
    if(this.player!==p){this.player=p;this.x=p.x;this.y=p.y;this.distance=0;this.lastMoved=-Infinity;this.column=view(p.face);}
    const travel=Math.hypot(p.x-this.x,p.y-this.y);
    this.x=p.x;this.y=p.y;
    // Distance, rather than the input flag or time, drives planted walking feet.
    // Ignore teleports (respawning or loading another chamber).
    const moved=travel>.01&&travel<24;
    if(moved){this.distance+=travel;this.lastMoved=time;}
    else if(travel>=24){this.distance=0;this.lastMoved=-Infinity;}
    // Repeated draws of one simulation tick and brief path/collision pauses
    // must not insert the ready pose between consecutive walking frames.
    const walking=moved||time-this.lastMoved<STOP_GRACE;
    const swing=game.swing,progress=swing?Math.max(0,Math.min(1,1-swing.ttl/swing.total)):0;
    const angle=swing?.angle??p.face;
    // Overlap adjacent facing sectors slightly, so small waypoint/joystick
    // changes around a diagonal boundary do not flip the drawing back and forth.
    if(swing||angleDistance(angle,this.column*VIEW_ANGLE)>VIEW_ANGLE/2+TURN_MARGIN)this.column=view(angle);
    const row=swing?(progress<.14?3:progress<.52?4:progress<.86?5:0):0;
    const walkPhase=!swing&&walking?Math.floor(this.distance/PHASE_DISTANCE)%4:null;
    const column=this.column;
    let anchorX=SURVIVOR_SHEET.anchorsX[column],anchorY=SURVIVOR_SHEET.solesY[row];
    if(walkPhase!==null){
      const walk=SURVIVOR_WALK_SHEET,ratio=SURVIVOR_SHEET.height/walk.height;
      // Register the quiet head/torso to the ready view, allowing the two actual
      // legs to exchange ground contact without moving or resizing the body.
      anchorY=walk.headTop[column][walkPhase]/walk.sourceCell+(SURVIVOR_SHEET.solesY[0]-IDLE_HEAD_TOP[column]/181)*ratio;
      anchorX=walk.headX[column][walkPhase]/walk.sourceCell-(IDLE_HEAD_X[column]/181-anchorX)*ratio;
    }
    return {column,row,walkPhase,progress,anchorX,anchorY};
  }
}
