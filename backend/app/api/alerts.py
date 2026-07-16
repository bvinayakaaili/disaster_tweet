from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from app.db.session import get_db
from app.db.models import Alert
from app.schemas.alerts import AlertResponse
from app.api.auth import RoleChecker
from app.services.websocket_manager import websocket_manager

router = APIRouter()

@router.get("", response_model=List[AlertResponse])
def get_alerts(
    acknowledged: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Alert)
    if acknowledged is not None:
        query = query.filter(Alert.is_acknowledged == acknowledged)
        
    alerts = query.order_by(desc(Alert.created_at)).all()
    return alerts

@router.put("/{alert_id}/acknowledge", response_model=AlertResponse)
async def acknowledge_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["Responder", "Admin"]))
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    alert.is_acknowledged = True
    db.commit()
    db.refresh(alert)
    
    # Broadcast update
    alert_payload = {
        "id": alert.id,
        "event_id": alert.event_id,
        "post_id": alert.post_id,
        "message": alert.message,
        "severity": alert.severity,
        "is_acknowledged": alert.is_acknowledged,
        "created_at": alert.created_at.isoformat()
    }
    
    await websocket_manager.broadcast({
        "type": "ALERT_UPDATE",
        "data": alert_payload
    })
    
    return alert

@router.post("/{alert_id}/escalate", response_model=AlertResponse)
async def escalate_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["Responder", "Admin"]))
):
    """
    Escalates an alert to Critical severity, adding warning flags.
    """
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    alert.severity = "Critical"
    alert.message = f"[ESCALATED] {alert.message}"
    db.commit()
    db.refresh(alert)
    
    # Broadcast update
    alert_payload = {
        "id": alert.id,
        "event_id": alert.event_id,
        "post_id": alert.post_id,
        "message": alert.message,
        "severity": alert.severity,
        "is_acknowledged": alert.is_acknowledged,
        "created_at": alert.created_at.isoformat()
    }
    
    await websocket_manager.broadcast({
        "type": "ALERT_UPDATE",
        "data": alert_payload
    })
    
    return alert
