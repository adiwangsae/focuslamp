from dataclasses import dataclass
from app.config import Settings


@dataclass(frozen=True)
class MqttBrokerConfig:
    broker_host: str
    broker_port: int
    use_tls: bool
    topic_prefix: str
    has_credentials: bool

    def command_topic(self, hardware_id: str) -> str:
        return f"{self.topic_prefix}/{hardware_id}/command"

    def telemetry_topic(self, hardware_id: str) -> str:
        return f"{self.topic_prefix}/{hardware_id}/telemetry"


def build_mqtt_config(settings: Settings) -> MqttBrokerConfig:
    return MqttBrokerConfig(
        broker_host=settings.mqtt_broker_host,
        broker_port=settings.mqtt_broker_port,
        use_tls=settings.mqtt_use_tls,
        topic_prefix=settings.mqtt_topic_prefix.strip("/") or "focuslamp",
        has_credentials=bool(settings.mqtt_username and settings.mqtt_password),
    )
