use crate::error::AppResult;
use crate::google::gemini::Gemini;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum RouteStatus {
    Available,
    Limited,
    Unavailable,
    Unknown,
    Error,
    ManualFallback,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RouteInfo {
    pub route: String,
    pub model_id: Option<String>,
    pub status: RouteStatus,
    pub detail: Option<String>,
    pub last_error: Option<String>,
    pub checked_at: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct RouteStatusMap(pub HashMap<String, RouteInfo>);

impl RouteStatusMap {
    pub fn set(&mut self, info: RouteInfo) {
        self.0.insert(info.route.clone(), info);
    }
}

fn info(
    route: &str,
    status: RouteStatus,
    model_id: Option<String>,
    detail: &str,
    error: Option<String>,
    now: &str,
) -> RouteInfo {
    RouteInfo {
        route: route.into(),
        model_id,
        status,
        detail: Some(detail.into()),
        last_error: error,
        checked_at: Some(now.into()),
    }
}

pub async fn detect(api_key: Option<&str>) -> AppResult<RouteStatusMap> {
    let now = chrono::Local::now().to_rfc3339();
    let mut map = RouteStatusMap::default();
    let Some(key) = api_key else {
        map.set(info(
            "gemini_text",
            RouteStatus::ManualFallback,
            None,
            "Add a Gemini key or use manual prompt mode",
            None,
            &now,
        ));
        map.set(info(
            "gemini_structured_json",
            RouteStatus::ManualFallback,
            None,
            "Add a Gemini key or use manual prompt mode",
            None,
            &now,
        ));
        map.set(info(
            "gemini_image",
            RouteStatus::ManualFallback,
            None,
            "Native image generation is not enabled in Phase 4",
            None,
            &now,
        ));
        map.set(info(
            "veo_video",
            RouteStatus::ManualFallback,
            None,
            "Native Veo generation is not enabled in Phase 4",
            None,
            &now,
        ));
        return Ok(map);
    };

    match Gemini::new(key.to_owned()).list_models().await {
        Ok(models) => {
            let model = models
                .iter()
                .find(|m| m.contains("flash"))
                .or_else(|| models.first())
                .cloned();
            let status = if model.is_some() {
                RouteStatus::Available
            } else {
                RouteStatus::Unavailable
            };
            map.set(info(
                "gemini_text",
                status,
                model.clone(),
                "Gemini generateContent route tested",
                None,
                &now,
            ));
            map.set(info(
                "gemini_structured_json",
                status,
                model,
                "Gemini JSON schema route available through generateContent",
                None,
                &now,
            ));
        }
        Err(error) => {
            let message = error.to_string();
            map.set(info(
                "gemini_text",
                RouteStatus::Error,
                None,
                "Gemini route test failed",
                Some(message.clone()),
                &now,
            ));
            map.set(info(
                "gemini_structured_json",
                RouteStatus::Error,
                None,
                "Gemini route test failed",
                Some(message),
                &now,
            ));
        }
    }
    map.set(info(
        "gemini_image",
        RouteStatus::ManualFallback,
        None,
        "Native image generation is not enabled in Phase 4",
        None,
        &now,
    ));
    map.set(info(
        "veo_video",
        RouteStatus::ManualFallback,
        None,
        "Native Veo generation is not enabled in Phase 4",
        None,
        &now,
    ));
    Ok(map)
}
