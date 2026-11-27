// Authored body, hand and sword share one frame. Equipment only changes combat
// stats; it never changes the character's grip or substitutes a floating weapon.
export const SURVIVOR_SHEET = {
  columns:8, rows:6, height:78,
  // The generated sheet has uneven transparent padding. Register the pelvis
  // by view and the planted soles by action without rescaling individual frames.
  anchorsX:[110,111,105,99,91,85,77,70].map(x=>x/181),
  solesY:[178,175,167,156,143,134].map(y=>y/181),
};

export class SurvivorAnimation {
  sample(game) {
    const p=game.player;
    if(this.player!==p){this.player=p;this.x=p.x;this.y=p.y;this.distance=0;}
    const travel=Math.hypot(p.x-this.x,p.y-this.y);
    this.x=p.x;this.y=p.y;
    // Distance, rather than the input flag or time, drives planted walking feet.
    // Ignore teleports (respawning or loading another chamber).
    const walking=travel>.01&&travel<24;
    if(walking)this.distance+=travel;
    const swing=game.swing,progress=swing?Math.max(0,Math.min(1,1-swing.ttl/swing.total)):0;
    const angle=swing?.angle??p.face;
    const column=((Math.round(angle/(Math.PI/4))%8)+8)%8;
    const row=swing?(progress<.14?3:progress<.52?4:progress<.86?5:0):walking?1+Math.floor(this.distance/12)%2:0;
    return {column,row,progress};
  }
}
