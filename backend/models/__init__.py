from typing import Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator

VOICES = """af_heart am_michael af_bella am_adam af_nicole af_sarah af_sky am_eric
af_nova af_aoede am_fenrir af_jessica af_kore am_puck af_river""".split()


class Project(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=45)


class Script(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra='forbid')
    text: str = Field(min_length=1, max_length=10000)


class VoiceSettings(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    voice: str = 'af_heart'
    language: Literal['en-us'] = 'en-us'
    speed: float = Field(default=1, ge=.5, le=1.5)
    pitch: int = Field(default=0, ge=-3, le=3)
    format: Literal['wav', 'mp3'] = 'wav'

    @field_validator('voice')
    @classmethod
    def known_voice(cls, value):
        from backend.services.profiles import exists
        if not exists(value):
            raise ValueError('Unknown voice')
        return value


class Generation(Script, VoiceSettings):
    project_id: int


class Preset(VoiceSettings):
    name: str = Field(min_length=1, max_length=45)


class RecordingName(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)


class ReplaceRecording(RecordingName):
    version: int = Field(ge=0)
