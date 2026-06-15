use crate::error::{AppError, AppResult};
use serde::{Deserialize, Serialize};

const BASE: &str = "https://generativelanguage.googleapis.com/v1beta";

pub struct Gemini {
    http: reqwest::Client,
    api_key: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenTextReq {
    pub model: String,
    pub prompt: String,
    pub system: Option<String>,
    pub json_schema: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GenTextResp {
    pub text: String,
    pub model: String,
}

#[derive(Deserialize)]
struct ModelsResponse {
    models: Option<Vec<ModelRow>>,
}
#[derive(Deserialize)]
struct ModelRow {
    name: String,
    #[serde(default, rename = "displayName")]
    display_name: String,
    #[serde(default)]
    version: String,
    #[serde(default, rename = "supportedGenerationMethods")]
    supported_generation_methods: Vec<String>,
    #[serde(default, rename = "inputTokenLimit")]
    input_token_limit: i64,
    #[serde(default, rename = "outputTokenLimit")]
    output_token_limit: i64,
}

/// Safe model metadata — no API key, no token content.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelDetail {
    pub model_name: String,
    pub display_name: String,
    pub version: String,
    pub supported_actions: Vec<String>,
    pub input_token_limit: i64,
    pub output_token_limit: i64,
}

impl Gemini {
    pub fn new(api_key: String) -> Self {
        Self {
            http: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(60))
                .build()
                .unwrap_or_default(),
            api_key,
        }
    }

    pub async fn list_models(&self) -> AppResult<Vec<String>> {
        let response = self
            .http
            .get(format!("{BASE}/models"))
            .header("x-goog-api-key", &self.api_key)
            .send()
            .await?;
        let response = checked(response).await?;
        let payload: ModelsResponse = response.json().await?;
        Ok(payload
            .models
            .unwrap_or_default()
            .into_iter()
            .filter(|model| {
                model
                    .supported_generation_methods
                    .iter()
                    .any(|method| method == "generateContent")
            })
            .map(|model| model.name.trim_start_matches("models/").to_string())
            .collect())
    }

    /// Returns full model metadata for all models the key can access.
    /// Makes exactly one HTTP request (model-list only — no generation).
    pub async fn list_models_detailed(&self) -> AppResult<Vec<ModelDetail>> {
        let response = self
            .http
            .get(format!("{BASE}/models"))
            .header("x-goog-api-key", &self.api_key)
            .send()
            .await?;
        let response = checked(response).await?;
        let payload: ModelsResponse = response.json().await?;
        Ok(payload
            .models
            .unwrap_or_default()
            .into_iter()
            .map(|m| ModelDetail {
                model_name: m.name.trim_start_matches("models/").to_string(),
                display_name: m.display_name,
                version: m.version,
                supported_actions: m.supported_generation_methods,
                input_token_limit: m.input_token_limit,
                output_token_limit: m.output_token_limit,
            })
            .collect())
    }

    pub async fn preferred_model(&self) -> AppResult<String> {
        let models = self.list_models().await?;
        models
            .iter()
            .find(|model| model.contains("flash"))
            .or_else(|| models.first())
            .cloned()
            .ok_or_else(|| AppError::RouteUnavailable {
                route: "gemini_text".into(),
                reason: "no generateContent model available".into(),
            })
    }

    pub async fn generate_text(&self, request: GenTextReq) -> AppResult<GenTextResp> {
        let model = request.model.trim_start_matches("models/").to_string();
        let mut body = serde_json::json!({
            "contents": [{"role":"user","parts":[{"text":request.prompt}]}]
        });
        if let Some(system) = request.system {
            body["systemInstruction"] = serde_json::json!({"parts":[{"text":system}]});
        }
        if let Some(schema) = request.json_schema {
            body["generationConfig"] = serde_json::json!({
                "responseMimeType": "application/json",
                "responseJsonSchema": schema
            });
        }
        let response = self
            .http
            .post(format!("{BASE}/models/{model}:generateContent"))
            .header("x-goog-api-key", &self.api_key)
            .json(&body)
            .send()
            .await?;
        let response = checked(response).await?;
        let payload: serde_json::Value = response.json().await?;
        let text = payload
            .pointer("/candidates/0/content/parts/0/text")
            .and_then(|value| value.as_str())
            .ok_or_else(|| AppError::Other("Gemini returned no text candidate".into()))?
            .to_string();
        Ok(GenTextResp { text, model })
    }
}

async fn checked(response: reqwest::Response) -> AppResult<reqwest::Response> {
    if response.status().is_success() {
        return Ok(response);
    }
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    let message = serde_json::from_str::<serde_json::Value>(&body)
        .ok()
        .and_then(|value| {
            value
                .pointer("/error/message")
                .and_then(|value| value.as_str())
                .map(str::to_string)
        })
        .unwrap_or_else(|| "Gemini request failed".into());
    let safe = message.chars().take(240).collect::<String>();
    Err(AppError::Other(format!("Gemini HTTP {status}: {safe}")))
}
